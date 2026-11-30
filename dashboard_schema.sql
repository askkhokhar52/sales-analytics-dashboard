-- =====================================================================
-- Sales Dashboard Database (PostgreSQL 14+)
-- Works on local Postgres, Supabase, Neon, Railway, etc.
-- Run:  psql "$DATABASE_URL" -f dashboard_schema.sql
-- =====================================================================

DROP VIEW  IF EXISTS v_kpi_summary, v_monthly_revenue, v_top_products,
                     v_sales_by_category, v_sales_by_region CASCADE;
DROP TABLE IF EXISTS order_items, orders, products, categories, customers CASCADE;

-- ---------------------------------------------------------------------
-- 1. TABLES
-- ---------------------------------------------------------------------
CREATE TABLE customers (
    customer_id  SERIAL PRIMARY KEY,
    full_name    VARCHAR(100) NOT NULL,
    email        VARCHAR(150) NOT NULL UNIQUE,
    region       VARCHAR(30)  NOT NULL
                 CHECK (region IN ('North America','Europe','Asia','Middle East','South America')),
    created_at   TIMESTAMP    NOT NULL DEFAULT NOW()
);

CREATE TABLE categories (
    category_id  SERIAL PRIMARY KEY,
    name         VARCHAR(60) NOT NULL UNIQUE
);

CREATE TABLE products (
    product_id   SERIAL PRIMARY KEY,
    category_id  INT           NOT NULL REFERENCES categories(category_id),
    name         VARCHAR(120)  NOT NULL,
    price        NUMERIC(10,2) NOT NULL CHECK (price > 0),
    cost         NUMERIC(10,2) NOT NULL CHECK (cost >= 0),
    is_active    BOOLEAN       NOT NULL DEFAULT TRUE
);

CREATE TABLE orders (
    order_id      SERIAL PRIMARY KEY,
    customer_id   INT           NOT NULL REFERENCES customers(customer_id),
    order_date    TIMESTAMP     NOT NULL,
    status        VARCHAR(20)   NOT NULL
                  CHECK (status IN ('completed','shipped','pending','cancelled','refunded')),
    total_amount  NUMERIC(12,2) NOT NULL DEFAULT 0
);

CREATE TABLE order_items (
    order_item_id SERIAL PRIMARY KEY,
    order_id      INT           NOT NULL REFERENCES orders(order_id) ON DELETE CASCADE,
    product_id    INT           NOT NULL REFERENCES products(product_id),
    quantity      INT           NOT NULL CHECK (quantity > 0),
    unit_price    NUMERIC(10,2) NOT NULL
);

-- ---------------------------------------------------------------------
-- 2. INDEXES (speed up dashboard filters and joins)
-- ---------------------------------------------------------------------
CREATE INDEX idx_orders_date     ON orders(order_date);
CREATE INDEX idx_orders_customer ON orders(customer_id);
CREATE INDEX idx_orders_status   ON orders(status);
CREATE INDEX idx_items_order     ON order_items(order_id);
CREATE INDEX idx_items_product   ON order_items(product_id);
CREATE INDEX idx_customers_region ON customers(region);

-- ---------------------------------------------------------------------
-- 3. SEED DATA
-- ---------------------------------------------------------------------
SELECT setseed(0.42);  -- reproducible random data

INSERT INTO categories (name) VALUES
  ('Electronics'), ('Clothing'), ('Home & Kitchen'), ('Sports'), ('Books');

INSERT INTO products (category_id, name, price, cost) VALUES
  (1, 'Wireless Headphones',  89.99,  45.00),
  (1, 'Smart Watch',         199.99, 110.00),
  (1, 'Bluetooth Speaker',    59.99,  28.00),
  (2, 'Running Jacket',       79.99,  35.00),
  (2, 'Denim Jeans',          49.99,  20.00),
  (3, 'Coffee Maker',         69.99,  32.00),
  (3, 'Air Fryer',           119.99,  62.00),
  (4, 'Yoga Mat',             24.99,   9.00),
  (4, 'Dumbbell Set',         89.00,  44.00),
  (5, 'Data Science Handbook',39.99,  14.00),
  (5, 'Business Strategy Guide',29.99, 10.00),
  (3, 'Desk Lamp',            34.99,  14.00);

-- 200 customers spread over the last ~2 years
INSERT INTO customers (full_name, email, region, created_at)
SELECT 'Customer ' || g,
       'customer' || g || '@example.com',
       (ARRAY['North America','Europe','Asia','Middle East','South America'])[1 + floor(random()*5)::int],
       NOW() - (random() * 730 || ' days')::interval
FROM generate_series(1, 200) g;

-- 3,000 orders over the last 12 months (weighted statuses)
INSERT INTO orders (customer_id, order_date, status)
SELECT 1 + floor(random()*200)::int,
       NOW() - (random() * 365 || ' days')::interval,
       CASE
         WHEN r < 0.65 THEN 'completed'
         WHEN r < 0.80 THEN 'shipped'
         WHEN r < 0.90 THEN 'pending'
         WHEN r < 0.96 THEN 'cancelled'
         ELSE 'refunded'
       END
FROM (SELECT random() AS r FROM generate_series(1, 3000)) t;

-- 1-4 line items per order
WITH picks AS MATERIALIZED (
  SELECT o.order_id,
         (1 + floor(random()*12))::int AS product_id,
         (1 + floor(random()*3))::int  AS qty
  FROM orders o
  CROSS JOIN LATERAL generate_series(1, 1 + floor(random()*4)::int) n
)
INSERT INTO order_items (order_id, product_id, quantity, unit_price)
SELECT pk.order_id, pk.product_id, pk.qty, p.price
FROM picks pk
JOIN products p ON p.product_id = pk.product_id;

-- Roll item totals up into orders
UPDATE orders o
SET total_amount = s.total
FROM (SELECT order_id, SUM(quantity * unit_price) AS total
      FROM order_items GROUP BY order_id) s
WHERE s.order_id = o.order_id;

-- ---------------------------------------------------------------------
-- 4. DASHBOARD VIEWS (revenue excludes cancelled / refunded orders)
-- ---------------------------------------------------------------------
CREATE VIEW v_kpi_summary AS
SELECT
    COALESCE(SUM(o.total_amount), 0)                         AS total_revenue,
    COUNT(*)                                                 AS total_orders,
    COALESCE(ROUND(AVG(o.total_amount), 2), 0)               AS avg_order_value,
    COUNT(DISTINCT o.customer_id)                            AS active_customers
FROM orders o
WHERE o.status IN ('completed','shipped','pending');

CREATE VIEW v_monthly_revenue AS
SELECT DATE_TRUNC('month', o.order_date)::date AS month,
       SUM(o.total_amount)                     AS revenue,
       COUNT(*)                                AS orders
FROM orders o
WHERE o.status IN ('completed','shipped','pending')
GROUP BY 1
ORDER BY 1;

CREATE VIEW v_top_products AS
SELECT p.product_id,
       p.name,
       c.name                                   AS category,
       SUM(oi.quantity)                         AS units_sold,
       SUM(oi.quantity * oi.unit_price)         AS revenue,
       SUM(oi.quantity * (oi.unit_price - p.cost)) AS profit
FROM order_items oi
JOIN orders o     ON o.order_id = oi.order_id
JOIN products p   ON p.product_id = oi.product_id
JOIN categories c ON c.category_id = p.category_id
WHERE o.status IN ('completed','shipped','pending')
GROUP BY p.product_id, p.name, c.name
ORDER BY revenue DESC;

CREATE VIEW v_sales_by_category AS
SELECT c.name AS category,
       SUM(oi.quantity * oi.unit_price) AS revenue
FROM order_items oi
JOIN orders o     ON o.order_id = oi.order_id
JOIN products p   ON p.product_id = oi.product_id
JOIN categories c ON c.category_id = p.category_id
WHERE o.status IN ('completed','shipped','pending')
GROUP BY c.name
ORDER BY revenue DESC;

CREATE VIEW v_sales_by_region AS
SELECT cu.region,
       COUNT(o.order_id)   AS orders,
       SUM(o.total_amount) AS revenue
FROM orders o
JOIN customers cu ON cu.customer_id = o.customer_id
WHERE o.status IN ('completed','shipped','pending')
GROUP BY cu.region
ORDER BY revenue DESC;

-- ---------------------------------------------------------------------
-- 5. QUICK CHECKS
-- ---------------------------------------------------------------------
-- SELECT * FROM v_kpi_summary;
-- SELECT * FROM v_monthly_revenue;
-- SELECT * FROM v_top_products LIMIT 5;
