/**
 * Every table this module reads that another module owns.
 *
 * Marketing automation answers questions like "who bought this category in the last ninety days and has not
 * opened anything since" — questions whose facts live in `sales`, `catalog` and `customers`. So it reads their
 * tables, and the review of this module rightly called that out: there were foreign table names spelled in
 * sixteen files, which is coupling nobody can audit and nothing can hold still.
 *
 * Naming them here does NOT decouple anything, and this file does not pretend to. What it buys is that the
 * coupling is ENUMERABLE: this list is the complete answer to "what does marketing read that it does not
 * own", a rename upstream is one edit rather than a search, and `__tests__/external-reads-are-declared.test.ts`
 * fails when a foreign table name is spelled anywhere else.
 *
 * Deliberately names only, not reader functions and not join fragments either.
 *
 * Readers returning rows are the wrong shape: These reads are analytical aggregates that join
 * marketing's own tables to these in ONE statement — attribution joins send events to runs to orders, the
 * subject document joins order lines to orders to category assignments to categories. The join is the point;
 * pulling the foreign rows into JS to join them in memory would turn a single indexed query into a population
 * walk, which is the one thing this module's guidance forbids outright. A seam that made the module slower and
 * more fragile while LOOKING decoupled would be worse than the honesty of this list.
 *
 * Join fragments were tried and removed. Ten queries join order lines to orders identically, and hoisting
 * that shape would save nine copies of one condition — but it puts a constant where a reader expects to see
 * the query, and this very change showed the cost: the sibling line-filter guard reads the SQL as written and
 * reported ZERO queries the moment the table names moved behind constants. One layer of indirection was worth
 * it because it buys an enforced audit; a second buys tidiness and pays in guards that cannot see what they
 * guard. The review asked for auditable coupling, not for fewer joins.
 *
 * `ModuleInfo.optionalRequires` now exists, so "sales and catalog are optional" is expressible — but this
 * module has not claimed it yet: the declaration is a promise every reader has to keep, and `lib/capabilities.ts`
 * is the probe that earns it one reader at a time. The remaining fix beyond that is a platform data contract,
 * which this file is the seam for.
 */
/** `sales` — what somebody bought, when, for how much, and through which channel. */
export const SALES_ORDERS = 'sales_orders';
export const SALES_ORDER_LINES = 'sales_order_lines';
export const SALES_CHANNELS = 'sales_channels';
export const SALES_INVOICES = 'sales_invoices';
export const SALES_PAYMENTS = 'sales_payments';
export const SALES_QUOTES = 'sales_quotes';
export const SALES_QUOTE_LINES = 'sales_quote_lines';
export const SALES_SHIPMENTS = 'sales_shipments';
export const SALES_ORDER_RECURRENCES = 'sales_order_recurrences';
export const SALES_CREDIT_MEMOS = 'sales_credit_memos';
/**
 * `catalog` — the only purchase fact read live rather than from the order's snapshot.
 *
 * A category is a CURRENT classification while a sku is a historical fact, which is why the category
 * narrowing joins these and every other product fact comes from `catalog_snapshot` on the line.
 */
export const CATALOG_PRODUCTS = 'catalog_products';
export const CATALOG_PRODUCT_VARIANTS = 'catalog_product_variants';
export const CATALOG_PRODUCT_VARIANT_PRICES = 'catalog_product_variant_prices';
export const CATALOG_PRODUCT_CATEGORIES = 'catalog_product_categories';
export const CATALOG_PRODUCT_CATEGORY_ASSIGNMENTS = 'catalog_product_category_assignments';
/** `customers` — who the subject of a run actually is, and what has been said about them. */
export const CUSTOMER_ENTITIES = 'customer_entities';
export const CUSTOMER_PEOPLE = 'customer_people';
export const CUSTOMER_TAGS = 'customer_tags';
export const CUSTOMER_TAG_ASSIGNMENTS = 'customer_tag_assignments';
/**
 * Deal ↔ person links. Open Mercato `0.12` names this table `customer_deal_people`
 * (`CustomerDealPersonLink` in `customers/data/entities.ts`). A different spelling matches no relation.
 */
export const CUSTOMER_DEAL_PEOPLE = 'customer_deal_people';
export const CUSTOMER_DEALS = 'customer_deals';
export const CUSTOMER_DEAL_COMPANIES = 'customer_deal_companies';
export const CUSTOMER_PERSON_COMPANY_LINKS = 'customer_person_company_links';
export const CUSTOMER_PERSON_COMPANY_ROLES = 'customer_person_company_roles';
export const CUSTOMER_ENTITY_ROLES = 'customer_entity_roles';
export const CUSTOMER_DEAL_STAGE_TRANSITIONS = 'customer_deal_stage_transitions';
export const MESSAGE_CHANNEL_LINKS = 'message_channel_links';
export const EXTERNAL_MESSAGES = 'external_messages';
/** Directory organizations, used to resolve a public landing-page slug to a scope. */
export const ORGANIZATIONS = 'organizations';
/** Optional commerce and service tables actually queried by this module. */
export const PROMOTIONS = 'promotions';
export const PROMOTION_GENERATED_CODES = 'promotion_generated_codes';
export const PROMOTION_RULES = 'promotion_rules';
export const SALES_RETURNS = 'sales_returns';
export const SALES_RETURN_LINES = 'sales_return_lines';
export const WARRANTY_CLAIMS = 'warranty_claims';
export const USER_DEVICES = 'user_devices';
/** Staff directory, used to address growth-anomaly notifications when feature fan-out is empty. */
export const USERS = 'users';
export const CUSTOMER_USERS = 'customer_users';
export const COMMUNICATION_CHANNELS = 'communication_channels';
export const USER_TASKS = 'user_tasks';
export const WMS_INVENTORY_BALANCES = 'wms_inventory_balances';
/** `currencies` — stored historical FX rates. Read locally; never fetched over HTTP on a report GET. */
export const EXCHANGE_RATES = 'exchange_rates';
