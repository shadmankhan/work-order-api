import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    CREATE TYPE work_order_priority AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')
  `.execute(db);

  await sql`
    CREATE TYPE work_order_status AS ENUM (
      'OPEN',
      'IN_PROGRESS',
      'ON_HOLD',
      'COMPLETED',
      'CANCELLED'
    )
  `.execute(db);

  await sql`
    CREATE TABLE users (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      name varchar(100) NOT NULL,
      email varchar(255) NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT users_name_not_blank CHECK (btrim(name) <> '')
    )
  `.execute(db);

  await sql`
    CREATE UNIQUE INDEX users_email_lower_key ON users (lower(email))
  `.execute(db);

  await sql`
    CREATE TABLE work_orders (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      title varchar(200) NOT NULL,
      description text NOT NULL,
      priority work_order_priority NOT NULL,
      status work_order_status NOT NULL DEFAULT 'OPEN',
      owner_id uuid NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT work_orders_title_not_blank CHECK (btrim(title) <> ''),
      CONSTRAINT work_orders_description_not_blank CHECK (btrim(description) <> ''),
      CONSTRAINT work_orders_description_length CHECK (char_length(description) <= 5000),
      CONSTRAINT work_orders_owner_id_fkey
        FOREIGN KEY (owner_id) REFERENCES users (id) ON DELETE SET NULL
    )
  `.execute(db);

  await sql`
    CREATE INDEX work_orders_status_priority_created_id_idx
      ON work_orders (status, priority, created_at DESC, id DESC)
  `.execute(db);

  await sql`
    CREATE INDEX work_orders_status_created_id_idx
      ON work_orders (status, created_at DESC, id DESC)
  `.execute(db);

  await sql`
    CREATE INDEX work_orders_priority_created_id_idx
      ON work_orders (priority, created_at DESC, id DESC)
  `.execute(db);

  await sql`
    CREATE INDEX work_orders_created_id_idx
      ON work_orders (created_at DESC, id DESC)
  `.execute(db);

  await sql`
    CREATE INDEX work_orders_owner_id_idx ON work_orders (owner_id)
  `.execute(db);

  await sql`
    CREATE TABLE work_order_status_history (
      id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      work_order_id uuid NOT NULL,
      from_status work_order_status NOT NULL,
      to_status work_order_status NOT NULL,
      changed_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT work_order_status_history_statuses_differ
        CHECK (from_status <> to_status),
      CONSTRAINT work_order_status_history_work_order_id_fkey
        FOREIGN KEY (work_order_id) REFERENCES work_orders (id) ON DELETE CASCADE
    )
  `.execute(db);

  await sql`
    CREATE INDEX work_order_status_history_work_order_changed_idx
      ON work_order_status_history (work_order_id, changed_at)
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP TABLE IF EXISTS work_order_status_history`.execute(db);
  await sql`DROP TABLE IF EXISTS work_orders`.execute(db);
  await sql`DROP TABLE IF EXISTS users`.execute(db);
  await sql`DROP TYPE IF EXISTS work_order_status`.execute(db);
  await sql`DROP TYPE IF EXISTS work_order_priority`.execute(db);
}
