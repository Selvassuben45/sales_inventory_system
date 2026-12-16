# Physical database dictionary

Generated with `python -m app.dictionary`. See [business rules](data-dictionary.md).

## `users`

| Column | MySQL type | Nullable | Keys and references |
| --- | --- | --- | --- |
| `id` | BIGINT | No | PK, AUTO_INCREMENT |
| `full_name` | VARCHAR(120) | No |  |
| `email` | VARCHAR(254) | No |  |
| `password_hash` | VARCHAR(255) | No |  |
| `is_active` | BOOL | No |  |
| `last_login_at` | DATETIME(6) | Yes |  |
| `created_at` | DATETIME(6) | No |  |
| `created_by` | BIGINT | Yes | FK → users.id ON DELETE RESTRICT |
| `updated_at` | DATETIME(6) | Yes |  |
| `updated_by` | BIGINT | Yes | FK → users.id ON DELETE RESTRICT |

- Unique `email`

## `categories`

| Column | MySQL type | Nullable | Keys and references |
| --- | --- | --- | --- |
| `id` | BIGINT | No | PK, AUTO_INCREMENT |
| `name` | VARCHAR(120) | No |  |
| `description` | TEXT | Yes |  |
| `is_active` | BOOL | No |  |
| `created_at` | DATETIME(6) | No |  |
| `created_by` | BIGINT | Yes | FK → users.id ON DELETE RESTRICT |
| `updated_at` | DATETIME(6) | Yes |  |
| `updated_by` | BIGINT | Yes | FK → users.id ON DELETE RESTRICT |

- Unique `name`

## `customers`

| Column | MySQL type | Nullable | Keys and references |
| --- | --- | --- | --- |
| `id` | BIGINT | No | PK, AUTO_INCREMENT |
| `name` | VARCHAR(120) | No |  |
| `email` | VARCHAR(254) | Yes |  |
| `phone` | VARCHAR(32) | Yes |  |
| `address` | TEXT | Yes |  |
| `is_active` | BOOL | No |  |
| `created_at` | DATETIME(6) | No |  |
| `created_by` | BIGINT | Yes | FK → users.id ON DELETE RESTRICT |
| `updated_at` | DATETIME(6) | Yes |  |
| `updated_by` | BIGINT | Yes | FK → users.id ON DELETE RESTRICT |

## `outbox_events`

| Column | MySQL type | Nullable | Keys and references |
| --- | --- | --- | --- |
| `id` | BIGINT | No | PK, AUTO_INCREMENT |
| `event_id` | VARCHAR(64) | No |  |
| `event_type` | VARCHAR(30) | No |  |
| `aggregate_type` | VARCHAR(30) | No |  |
| `aggregate_id` | BIGINT | No |  |
| `payload` | JSON | No |  |
| `status` | VARCHAR(20) | No |  |
| `attempts` | INTEGER | No |  |
| `next_attempt_at` | DATETIME(6) | No |  |
| `sent_at` | DATETIME(6) | Yes |  |
| `created_at` | DATETIME(6) | No |  |
| `created_by` | BIGINT | Yes | FK → users.id ON DELETE RESTRICT |
| `updated_at` | DATETIME(6) | Yes |  |
| `updated_by` | BIGINT | Yes | FK → users.id ON DELETE RESTRICT |

- Index `status, next_attempt_at`
- Unique `event_id`

## `roles`

| Column | MySQL type | Nullable | Keys and references |
| --- | --- | --- | --- |
| `id` | BIGINT | No | PK, AUTO_INCREMENT |
| `name` | VARCHAR(20) | No |  |
| `description` | VARCHAR(200) | Yes |  |
| `created_at` | DATETIME(6) | No |  |
| `created_by` | BIGINT | Yes | FK → users.id ON DELETE RESTRICT |
| `updated_at` | DATETIME(6) | Yes |  |
| `updated_by` | BIGINT | Yes | FK → users.id ON DELETE RESTRICT |

- Unique `name`

## `sessions`

| Column | MySQL type | Nullable | Keys and references |
| --- | --- | --- | --- |
| `id` | BIGINT | No | PK, AUTO_INCREMENT |
| `user_id` | BIGINT | No | FK → users.id ON DELETE RESTRICT |
| `refresh_token_hash` | VARCHAR(64) | No |  |
| `expires_at` | DATETIME(6) | No |  |
| `revoked_at` | DATETIME(6) | Yes |  |
| `created_at` | DATETIME(6) | No |  |
| `created_by` | BIGINT | Yes | FK → users.id ON DELETE RESTRICT |
| `updated_at` | DATETIME(6) | Yes |  |
| `updated_by` | BIGINT | Yes | FK → users.id ON DELETE RESTRICT |

- Unique `refresh_token_hash`

## `system_settings`

| Column | MySQL type | Nullable | Keys and references |
| --- | --- | --- | --- |
| `id` | BIGINT | No | PK |
| `approval_threshold` | NUMERIC(12, 2) | No |  |
| `currency` | VARCHAR(3) | No |  |
| `created_at` | DATETIME(6) | No |  |
| `created_by` | BIGINT | Yes | FK → users.id ON DELETE RESTRICT |
| `updated_at` | DATETIME(6) | Yes |  |
| `updated_by` | BIGINT | Yes | FK → users.id ON DELETE RESTRICT |

- Check `id=1 AND approval_threshold>=0`

## `products`

| Column | MySQL type | Nullable | Keys and references |
| --- | --- | --- | --- |
| `id` | BIGINT | No | PK, AUTO_INCREMENT |
| `category_id` | BIGINT | No | FK → categories.id ON DELETE RESTRICT |
| `sku` | VARCHAR(64) | No |  |
| `image_key` | VARCHAR(24) | Yes |  |
| `specifications` | VARCHAR(500) | Yes |  |
| `name` | VARCHAR(120) | No |  |
| `unit_price` | NUMERIC(12, 2) | No |  |
| `tax_rate` | NUMERIC(9, 4) | No |  |
| `is_active` | BOOL | No |  |
| `created_at` | DATETIME(6) | No |  |
| `created_by` | BIGINT | Yes | FK → users.id ON DELETE RESTRICT |
| `updated_at` | DATETIME(6) | Yes |  |
| `updated_by` | BIGINT | Yes | FK → users.id ON DELETE RESTRICT |

- Check `unit_price>=0 AND tax_rate>=0`
- Unique `sku`

## `sales_orders`

| Column | MySQL type | Nullable | Keys and references |
| --- | --- | --- | --- |
| `id` | BIGINT | No | PK, AUTO_INCREMENT |
| `order_number` | VARCHAR(50) | No |  |
| `customer_id` | BIGINT | No | FK → customers.id ON DELETE RESTRICT |
| `idempotency_key` | VARCHAR(128) COLLATE utf8mb4_bin | No |  |
| `request_hash` | VARCHAR(64) | No |  |
| `approval_threshold` | NUMERIC(12, 2) | No |  |
| `requires_approval` | BOOL | No |  |
| `subtotal` | NUMERIC(12, 2) | No |  |
| `tax_amount` | NUMERIC(12, 2) | No |  |
| `total_amount` | NUMERIC(12, 2) | No |  |
| `status` | VARCHAR(30) | No |  |
| `created_at` | DATETIME(6) | No |  |
| `created_by` | BIGINT | Yes | FK → users.id ON DELETE RESTRICT |
| `updated_at` | DATETIME(6) | Yes |  |
| `updated_by` | BIGINT | Yes | FK → users.id ON DELETE RESTRICT |

- Index `status`
- Unique `created_by, idempotency_key`
- Unique `order_number`

## `user_roles`

| Column | MySQL type | Nullable | Keys and references |
| --- | --- | --- | --- |
| `user_id` | BIGINT | No | PK, FK → users.id ON DELETE RESTRICT |
| `role_id` | BIGINT | No | PK, FK → roles.id ON DELETE RESTRICT |
| `created_at` | DATETIME(6) | No |  |
| `created_by` | BIGINT | Yes | FK → users.id ON DELETE RESTRICT |
| `updated_at` | DATETIME(6) | Yes |  |
| `updated_by` | BIGINT | Yes | FK → users.id ON DELETE RESTRICT |

## `approval_requests`

| Column | MySQL type | Nullable | Keys and references |
| --- | --- | --- | --- |
| `id` | BIGINT | No | PK, AUTO_INCREMENT |
| `order_id` | BIGINT | No | FK → sales_orders.id ON DELETE RESTRICT |
| `decision` | VARCHAR(30) | No |  |
| `decided_by` | BIGINT | Yes | FK → users.id ON DELETE RESTRICT |
| `requested_at` | DATETIME(6) | No |  |
| `decided_at` | DATETIME(6) | Yes |  |
| `rejection_reason` | TEXT | Yes |  |
| `created_at` | DATETIME(6) | No |  |
| `created_by` | BIGINT | Yes | FK → users.id ON DELETE RESTRICT |
| `updated_at` | DATETIME(6) | Yes |  |
| `updated_by` | BIGINT | Yes | FK → users.id ON DELETE RESTRICT |

- Unique `order_id`

## `inventory`

| Column | MySQL type | Nullable | Keys and references |
| --- | --- | --- | --- |
| `id` | BIGINT | No | PK, AUTO_INCREMENT |
| `product_id` | BIGINT | No | FK → products.id ON DELETE RESTRICT |
| `quantity_on_hand` | INTEGER | No |  |
| `quantity_reserved` | INTEGER | No |  |
| `created_at` | DATETIME(6) | No |  |
| `created_by` | BIGINT | Yes | FK → users.id ON DELETE RESTRICT |
| `updated_at` | DATETIME(6) | Yes |  |
| `updated_by` | BIGINT | Yes | FK → users.id ON DELETE RESTRICT |

- Check `quantity_reserved>=0 AND quantity_on_hand>=quantity_reserved`
- Unique `product_id`

## `inventory_movements`

| Column | MySQL type | Nullable | Keys and references |
| --- | --- | --- | --- |
| `id` | BIGINT | No | PK, AUTO_INCREMENT |
| `product_id` | BIGINT | No | FK → products.id ON DELETE RESTRICT |
| `movement_type` | VARCHAR(30) | No |  |
| `quantity_delta_on_hand` | INTEGER | No |  |
| `quantity_delta_reserved` | INTEGER | No |  |
| `reference_type` | VARCHAR(30) | No |  |
| `reference_id` | BIGINT | No |  |
| `notes` | TEXT | Yes |  |
| `created_at` | DATETIME(6) | No |  |
| `created_by` | BIGINT | Yes | FK → users.id ON DELETE RESTRICT |
| `updated_at` | DATETIME(6) | Yes |  |
| `updated_by` | BIGINT | Yes | FK → users.id ON DELETE RESTRICT |

## `notifications`

| Column | MySQL type | Nullable | Keys and references |
| --- | --- | --- | --- |
| `id` | BIGINT | No | PK, AUTO_INCREMENT |
| `user_id` | BIGINT | No | FK → users.id ON DELETE RESTRICT |
| `order_id` | BIGINT | Yes | FK → sales_orders.id ON DELETE RESTRICT |
| `type` | VARCHAR(30) | No |  |
| `message` | TEXT | No |  |
| `is_read` | BOOL | No |  |
| `created_at` | DATETIME(6) | No |  |
| `created_by` | BIGINT | Yes | FK → users.id ON DELETE RESTRICT |
| `updated_at` | DATETIME(6) | Yes |  |
| `updated_by` | BIGINT | Yes | FK → users.id ON DELETE RESTRICT |

- Index `user_id, is_read, created_at`

## `order_status_history`

| Column | MySQL type | Nullable | Keys and references |
| --- | --- | --- | --- |
| `id` | BIGINT | No | PK, AUTO_INCREMENT |
| `order_id` | BIGINT | No | FK → sales_orders.id ON DELETE RESTRICT |
| `old_status` | VARCHAR(30) | Yes |  |
| `new_status` | VARCHAR(30) | No |  |
| `changed_by` | BIGINT | No | FK → users.id ON DELETE RESTRICT |
| `comments` | TEXT | Yes |  |
| `created_at` | DATETIME(6) | No |  |
| `created_by` | BIGINT | Yes | FK → users.id ON DELETE RESTRICT |
| `updated_at` | DATETIME(6) | Yes |  |
| `updated_by` | BIGINT | Yes | FK → users.id ON DELETE RESTRICT |

- Index `order_id, created_at`

## `sales_order_items`

| Column | MySQL type | Nullable | Keys and references |
| --- | --- | --- | --- |
| `id` | BIGINT | No | PK, AUTO_INCREMENT |
| `order_id` | BIGINT | No | FK → sales_orders.id ON DELETE RESTRICT |
| `product_id` | BIGINT | No | FK → products.id ON DELETE RESTRICT |
| `quantity` | INTEGER | No |  |
| `unit_price` | NUMERIC(12, 2) | No |  |
| `tax_rate` | NUMERIC(9, 4) | No |  |
| `tax_amount` | NUMERIC(12, 2) | No |  |
| `line_total` | NUMERIC(12, 2) | No |  |
| `created_at` | DATETIME(6) | No |  |
| `created_by` | BIGINT | Yes | FK → users.id ON DELETE RESTRICT |
| `updated_at` | DATETIME(6) | Yes |  |
| `updated_by` | BIGINT | Yes | FK → users.id ON DELETE RESTRICT |

- Check `quantity>0 AND unit_price>=0 AND tax_rate>=0`

## `stock_reservations`

| Column | MySQL type | Nullable | Keys and references |
| --- | --- | --- | --- |
| `id` | BIGINT | No | PK, AUTO_INCREMENT |
| `order_item_id` | BIGINT | No | FK → sales_order_items.id ON DELETE RESTRICT |
| `quantity` | INTEGER | No |  |
| `status` | VARCHAR(20) | No |  |
| `created_at` | DATETIME(6) | No |  |
| `created_by` | BIGINT | Yes | FK → users.id ON DELETE RESTRICT |
| `updated_at` | DATETIME(6) | Yes |  |
| `updated_by` | BIGINT | Yes | FK → users.id ON DELETE RESTRICT |

- Check `quantity>0`
- Unique `order_item_id`
