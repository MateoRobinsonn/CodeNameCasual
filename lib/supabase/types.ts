// Hand-written to match supabase/migrations/0001_init.sql and 0003. Once the project
// is linked, prefer regenerating this with:
//   npx supabase gen types typescript --linked > lib/supabase/types.ts

export type ProductStatus = "draft" | "published" | "archived";
export type PaymentStatus =
  | "pending"
  | "approved"
  | "declined"
  | "expired"
  | "refunded"
  | "voided";
export type FulfillmentStatus =
  | "awaiting_payment"
  | "paid"
  | "preparing"
  | "shipped"
  | "delivered"
  | "canceled"
  | "refunded";
export type NotificationChannel = "email" | "sms";
export type NotificationRecipient = "buyer" | "seller";
export type NotificationStatus = "pending" | "sending" | "sent" | "failed";
export type ReservationStatus = "active" | "committed" | "released";
/** Return values of apply_payment_event() (migration 0004). */
export type PaymentEventOutcome =
  | "duplicate"
  | "unknown_reference"
  | "amount_mismatch"
  | "paid"
  | "already_paid"
  | "paid_needs_review"
  | "pending"
  | "declined"
  | "refunded"
  | "ignored";
export type CancelReason = "expired" | "admin";

export interface Database {
  public: {
    Tables: {
      products: {
        Row: {
          id: string;
          slug: string;
          name: string;
          description: string;
          category: string;
          status: ProductStatus;
          created_at: string;
          updated_at: string;
          // 0005_product_details
          material: string;
          care_instructions: string;
          size_guide: "brasier" | "panty" | "prenda" | null;
          featured: boolean;
        };
        Insert: Partial<Database["public"]["Tables"]["products"]["Row"]> & {
          slug: string;
          name: string;
          category: string;
        };
        Update: Partial<Database["public"]["Tables"]["products"]["Row"]>;
        Relationships: [];
      };
      product_images: {
        Row: {
          id: string;
          product_id: string;
          path: string;
          sort_order: number;
          alt_text: string;
        };
        Insert: Partial<
          Database["public"]["Tables"]["product_images"]["Row"]
        > & { product_id: string; path: string };
        Update: Partial<Database["public"]["Tables"]["product_images"]["Row"]>;
        Relationships: [
          {
            foreignKeyName: "product_images_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
      variants: {
        Row: {
          id: string;
          product_id: string;
          sku: string;
          size: string;
          color: string;
          price_cop_minor: number;
          stock_on_hand: number;
          active: boolean;
          // 0005_product_details
          weight_grams: number | null;
          length_cm: number | null;
          width_cm: number | null;
          height_cm: number | null;
        };
        Insert: Partial<Database["public"]["Tables"]["variants"]["Row"]> & {
          product_id: string;
          sku: string;
          size: string;
          color: string;
          price_cop_minor: number;
        };
        Update: Partial<Database["public"]["Tables"]["variants"]["Row"]>;
        Relationships: [
          {
            foreignKeyName: "variants_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
      orders: {
        Row: {
          id: string;
          order_number: string;
          buyer_name: string;
          buyer_phone: string;
          buyer_email: string;
          buyer_department: string;
          buyer_municipality: string;
          buyer_address: string;
          buyer_notes: string | null;
          subtotal_cop_minor: number;
          shipping_cop_minor: number;
          total_cop_minor: number;
          payment_status: PaymentStatus;
          fulfillment_status: FulfillmentStatus;
          created_at: string;
          updated_at: string;
          // 0004
          needs_review: boolean;
          review_reason: string | null;
          cancel_reason: CancelReason | null;
        };
        Insert: Partial<Database["public"]["Tables"]["orders"]["Row"]> & {
          order_number: string;
          buyer_name: string;
          buyer_phone: string;
          buyer_email: string;
          buyer_department: string;
          buyer_municipality: string;
          buyer_address: string;
          subtotal_cop_minor: number;
          shipping_cop_minor: number;
          total_cop_minor: number;
        };
        Update: Partial<Database["public"]["Tables"]["orders"]["Row"]>;
        Relationships: [];
      };
      order_items: {
        Row: {
          id: string;
          order_id: string;
          variant_id: string | null;
          sku: string;
          product_name: string;
          size: string;
          color: string;
          price_cop_minor: number;
          quantity: number;
        };
        Insert: Partial<Database["public"]["Tables"]["order_items"]["Row"]> & {
          order_id: string;
          sku: string;
          product_name: string;
          size: string;
          color: string;
          price_cop_minor: number;
          quantity: number;
        };
        Update: Partial<Database["public"]["Tables"]["order_items"]["Row"]>;
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "order_items_variant_id_fkey";
            columns: ["variant_id"];
            isOneToOne: false;
            referencedRelation: "variants";
            referencedColumns: ["id"];
          },
        ];
      };
      payments: {
        Row: {
          id: string;
          order_id: string;
          provider: string;
          provider_reference: string;
          provider_transaction_id: string | null;
          status: PaymentStatus;
          amount_cop_minor: number;
          updated_at: string;
          // 0004
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["payments"]["Row"]> & {
          order_id: string;
          provider: string;
          provider_reference: string;
          amount_cop_minor: number;
        };
        Update: Partial<Database["public"]["Tables"]["payments"]["Row"]>;
        Relationships: [
          {
            foreignKeyName: "payments_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
        ];
      };
      shipments: {
        Row: {
          id: string;
          order_id: string;
          carrier: string;
          guide_number: string | null;
          shipping_cost_cop_minor: number;
          status: string;
          tracking_url: string | null;
          shipped_at: string | null;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["shipments"]["Row"]> & {
          order_id: string;
        };
        Update: Partial<Database["public"]["Tables"]["shipments"]["Row"]>;
        Relationships: [
          {
            foreignKeyName: "shipments_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: true;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
        ];
      };
      notifications: {
        Row: {
          id: string;
          order_id: string;
          recipient_type: NotificationRecipient;
          channel: NotificationChannel;
          template: string;
          status: NotificationStatus;
          sent_at: string | null;
          provider_message_id: string | null;
          attempts: number;
          last_error: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<
          Database["public"]["Tables"]["notifications"]["Row"]
        > & {
          order_id: string;
          recipient_type: NotificationRecipient;
          channel: NotificationChannel;
          template: string;
        };
        Update: Partial<Database["public"]["Tables"]["notifications"]["Row"]>;
        Relationships: [
          {
            foreignKeyName: "notifications_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
        ];
      };
      payment_events: {
        Row: {
          id: string;
          provider: string;
          event_id: string;
          payload: Record<string, unknown>;
          processed_at: string | null;
          created_at: string;
          // 0004
          order_id: string | null;
          payment_id: string | null;
          reference: string | null;
          transaction_id: string | null;
          status: string | null;
          amount_cop_minor: number | null;
          outcome: PaymentEventOutcome | null;
        };
        Insert: Partial<
          Database["public"]["Tables"]["payment_events"]["Row"]
        > & { provider: string; event_id: string; payload: Record<string, unknown> };
        Update: Partial<Database["public"]["Tables"]["payment_events"]["Row"]>;
        Relationships: [
          {
            foreignKeyName: "payment_events_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payment_events_payment_id_fkey";
            columns: ["payment_id"];
            isOneToOne: false;
            referencedRelation: "payments";
            referencedColumns: ["id"];
          },
        ];
      };
      shipping_rates: {
        Row: {
          id: string;
          department: string;
          rate_cop_minor: number;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["shipping_rates"]["Row"]> & {
          department: string;
          rate_cop_minor: number;
        };
        Update: Partial<Database["public"]["Tables"]["shipping_rates"]["Row"]>;
        Relationships: [];
      };
      inventory_reservations: {
        Row: {
          id: string;
          order_id: string;
          variant_id: string;
          quantity: number;
          status: ReservationStatus;
          expires_at: string;
          created_at: string;
          resolved_at: string | null;
        };
        Insert: never;
        Update: never;
        Relationships: [
          {
            foreignKeyName: "inventory_reservations_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "inventory_reservations_variant_id_fkey";
            columns: ["variant_id"];
            isOneToOne: false;
            referencedRelation: "variants";
            referencedColumns: ["id"];
          },
        ];
      };
      stock_movements: {
        Row: {
          id: number;
          variant_id: string;
          order_id: string | null;
          delta: number;
          stock_after: number;
          reason: string;
          actor: string | null;
          created_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      create_order: {
        Args: {
          p_items: { variant_id: string; quantity: number }[];
          p_buyer: {
            name: string;
            phone: string;
            email: string;
            department: string;
            municipality: string;
            address: string;
            notes: string;
          };
          p_provider: string;
          p_payment_reference: string;
          p_reservation_minutes?: number;
        };
        Returns: {
          order_id: string;
          order_number: string;
          subtotal_cop_minor: number;
          shipping_cop_minor: number;
          total_cop_minor: number;
        }[];
      };
      get_available_stock: {
        Args: { p_variant_ids: string[] };
        Returns: { variant_id: string; available: number }[];
      };
      commit_order_inventory: {
        Args: { p_order_id: string };
        Returns: "committed" | "already_committed" | "insufficient_stock";
      };
      release_expired_reservations: {
        Args: Record<string, never>;
        Returns: number;
      };
      // 0004
      apply_payment_event: {
        Args: {
          p_provider: string;
          p_event_id: string;
          p_reference: string;
          p_transaction_id: string;
          p_status: "approved" | "declined" | "pending" | "voided" | "refunded" | "error";
          p_amount_cop_minor: number;
          p_metadata: Record<string, string | undefined>;
        };
        Returns: PaymentEventOutcome;
      };
      start_payment_attempt: {
        Args: {
          p_order_id: string;
          p_provider: string;
          p_reference: string;
          p_reservation_minutes?: number;
        };
        Returns: "created";
      };
      cancel_unpaid_order: {
        Args: { p_order_id: string };
        Returns: "canceled";
      };
    };
  };
}
