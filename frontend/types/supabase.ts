export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: any
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      ai_matches: {
        Row: {
          created_at: string | null
          id: string
          match_reason: string | null
          matched_user_id: string
          score: number
          status: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          match_reason?: string | null
          matched_user_id: string
          score: number
          status?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          match_reason?: string | null
          matched_user_id?: string
          score?: number
          status?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_matches_matched_user_id_fkey"
            columns: ["matched_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_matches_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      business_cards: {
        Row: {
          background_color: string | null
          energy_level: string | null
          font_style: string | null
          id: string
          nfc_tag_id: string | null
          primary_color: string | null
          qr_code_data: string | null
          scan_count: number | null
          secondary_color: string | null
          share_count: number | null
          show_logo: boolean | null
          show_photo: boolean | null
          show_qrcode: boolean | null
          template_id: string | null
          updated_at: string | null
          user_id: string
          vibe: string | null
        }
        Insert: {
          background_color?: string | null
          energy_level?: string | null
          font_style?: string | null
          id?: string
          nfc_tag_id?: string | null
          primary_color?: string | null
          qr_code_data?: string | null
          scan_count?: number | null
          secondary_color?: string | null
          share_count?: number | null
          show_logo?: boolean | null
          show_photo?: boolean | null
          show_qrcode?: boolean | null
          template_id?: string | null
          updated_at?: string | null
          user_id: string
          vibe?: string | null
        }
        Update: {
          background_color?: string | null
          energy_level?: string | null
          font_style?: string | null
          id?: string
          nfc_tag_id?: string | null
          primary_color?: string | null
          qr_code_data?: string | null
          scan_count?: number | null
          secondary_color?: string | null
          share_count?: number | null
          show_logo?: boolean | null
          show_photo?: boolean | null
          show_qrcode?: boolean | null
          template_id?: string | null
          updated_at?: string | null
          user_id?: string
          vibe?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "business_cards_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      chats: {
        Row: {
          created_at: string | null
          id: string
          is_active: boolean | null
          last_message_at: string | null
          last_message_text: string | null
          user1_id: string
          user2_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          last_message_at?: string | null
          last_message_text?: string | null
          user1_id: string
          user2_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          last_message_at?: string | null
          last_message_text?: string | null
          user1_id?: string
          user2_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chats_user1_id_fkey"
            columns: ["user1_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chats_user2_id_fkey"
            columns: ["user2_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      connection_requests: {
        Row: {
          created_at: string | null
          id: string
          message: string | null
          receiver_id: string
          request_via: string | null
          sender_id: string
          status: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          message?: string | null
          receiver_id: string
          request_via?: string | null
          sender_id: string
          status?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          message?: string | null
          receiver_id?: string
          request_via?: string | null
          sender_id?: string
          status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "connection_requests_receiver_id_fkey"
            columns: ["receiver_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "connection_requests_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      connections: {
        Row: {
          connected_user_id: string
          connected_via: string | null
          created_at: string | null
          id: string
          last_interaction_at: string | null
          notes: string | null
          relationship_strength: number | null
          status: string | null
          user_id: string
        }
        Insert: {
          connected_user_id: string
          connected_via?: string | null
          created_at?: string | null
          id?: string
          last_interaction_at?: string | null
          notes?: string | null
          relationship_strength?: number | null
          status?: string | null
          user_id: string
        }
        Update: {
          connected_user_id?: string
          connected_via?: string | null
          created_at?: string | null
          id?: string
          last_interaction_at?: string | null
          notes?: string | null
          relationship_strength?: number | null
          status?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "connections_connected_user_id_fkey"
            columns: ["connected_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "connections_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      educations: {
        Row: {
          created_at: string | null
          degree: string
          id: string
          institution: string
          updated_at: string | null
          user_id: string | null
          year: string | null
        }
        Insert: {
          created_at?: string | null
          degree: string
          id?: string
          institution: string
          updated_at?: string | null
          user_id?: string | null
          year?: string | null
        }
        Update: {
          created_at?: string | null
          degree?: string
          id?: string
          institution?: string
          updated_at?: string | null
          user_id?: string | null
          year?: string | null
        }
        Relationships: []
      }
      event_applications: {
        Row: {
          answers: Json | null
          created_at: string | null
          entry_pass_code: string | null
          event_id: string
          id: string
          payment_status: string | null
          status: string | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          answers?: Json | null
          created_at?: string | null
          entry_pass_code?: string | null
          event_id: string
          id?: string
          payment_status?: string | null
          status?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          answers?: Json | null
          created_at?: string | null
          entry_pass_code?: string | null
          event_id?: string
          id?: string
          payment_status?: string | null
          status?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_applications_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_applications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      event_media: {
        Row: {
          created_at: string | null
          description: string | null
          display_order: number | null
          duration_seconds: number | null
          event_id: string
          id: string
          is_featured: boolean | null
          media_type: string
          media_url: string
          thumbnail_url: string | null
          title: string | null
          uploaded_by: string | null
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          display_order?: number | null
          duration_seconds?: number | null
          event_id: string
          id?: string
          is_featured?: boolean | null
          media_type: string
          media_url: string
          thumbnail_url?: string | null
          title?: string | null
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          display_order?: number | null
          duration_seconds?: number | null
          event_id?: string
          id?: string
          is_featured?: boolean | null
          media_type?: string
          media_url?: string
          thumbnail_url?: string | null
          title?: string | null
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "event_media_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_media_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      event_registrations: {
        Row: {
          event_id: string
          id: string
          registered_at: string | null
          status: string | null
          user_id: string
        }
        Insert: {
          event_id: string
          id?: string
          registered_at?: string | null
          status?: string | null
          user_id: string
        }
        Update: {
          event_id?: string
          id?: string
          registered_at?: string | null
          status?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_registrations_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_registrations_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      event_roles: {
        Row: {
          assigned_by: string | null
          created_at: string | null
          event_id: string
          id: string
          role: string
          user_id: string
        }
        Insert: {
          assigned_by?: string | null
          created_at?: string | null
          event_id: string
          id?: string
          role: string
          user_id: string
        }
        Update: {
          assigned_by?: string | null
          created_at?: string | null
          event_id?: string
          id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_roles_assigned_by_fkey"
            columns: ["assigned_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_roles_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_roles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          address: string | null
          auto_approve: boolean | null
          category: string | null
          city: string | null
          country: string | null
          cover_image_url: string | null
          created_at: string | null
          currency: string | null
          current_attendees: number | null
          description: string | null
          enable_waitlist: boolean | null
          end_date: string | null
          event_type: string | null
          id: string
          is_paid: boolean | null
          is_public: boolean | null
          is_virtual: boolean | null
          max_attendees: number | null
          organizer_id: string
          registration_deadline: string | null
          registration_start_date: string | null
          requires_approval: boolean | null
          start_date: string
          status: string | null
          ticket_price: number | null
          title: string
          venue_name: string | null
          virtual_link: string | null
        }
        Insert: {
          address?: string | null
          auto_approve?: boolean | null
          category?: string | null
          city?: string | null
          country?: string | null
          cover_image_url?: string | null
          created_at?: string | null
          currency?: string | null
          current_attendees?: number | null
          description?: string | null
          enable_waitlist?: boolean | null
          end_date?: string | null
          event_type?: string | null
          id?: string
          is_paid?: boolean | null
          is_public?: boolean | null
          is_virtual?: boolean | null
          max_attendees?: number | null
          organizer_id: string
          registration_deadline?: string | null
          registration_start_date?: string | null
          requires_approval?: boolean | null
          start_date: string
          status?: string | null
          ticket_price?: number | null
          title: string
          venue_name?: string | null
          virtual_link?: string | null
        }
        Update: {
          address?: string | null
          auto_approve?: boolean | null
          category?: string | null
          city?: string | null
          country?: string | null
          cover_image_url?: string | null
          created_at?: string | null
          currency?: string | null
          current_attendees?: number | null
          description?: string | null
          enable_waitlist?: boolean | null
          end_date?: string | null
          event_type?: string | null
          id?: string
          is_paid?: boolean | null
          is_public?: boolean | null
          is_virtual?: boolean | null
          max_attendees?: number | null
          organizer_id?: string
          registration_deadline?: string | null
          registration_start_date?: string | null
          requires_approval?: boolean | null
          start_date?: string
          status?: string | null
          ticket_price?: number | null
          title?: string
          venue_name?: string | null
          virtual_link?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "events_organizer_id_fkey"
            columns: ["organizer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          chat_id: string
          content: string
          created_at: string | null
          id: string
          is_read: boolean | null
          media_url: string | null
          read_at: string | null
          sender_id: string
          type: string | null
        }
        Insert: {
          chat_id: string
          content: string
          created_at?: string | null
          id?: string
          is_read?: boolean | null
          media_url?: string | null
          read_at?: string | null
          sender_id: string
          type?: string | null
        }
        Update: {
          chat_id?: string
          content?: string
          created_at?: string | null
          id?: string
          is_read?: boolean | null
          media_url?: string | null
          read_at?: string | null
          sender_id?: string
          type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "messages_chat_id_fkey"
            columns: ["chat_id"]
            isOneToOne: false
            referencedRelation: "chats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string
          created_at: string | null
          data: Json | null
          id: string
          is_read: boolean | null
          title: string
          type: string
          user_id: string
        }
        Insert: {
          body: string
          created_at?: string | null
          data?: Json | null
          id?: string
          is_read?: boolean | null
          title: string
          type: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string | null
          data?: Json | null
          id?: string
          is_read?: boolean | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      portfolio_projects: {
        Row: {
          additional_images: string[] | null
          category: string | null
          content_type: string | null
          created_at: string | null
          description: string | null
          id: string
          image_url: string | null
          link_title: string | null
          link_url: string | null
          name: string
          project_url: string | null
          tags: string[] | null
          technologies: string[] | null
          updated_at: string | null
          user_id: string | null
        }
        Insert: {
          additional_images?: string[] | null
          category?: string | null
          content_type?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          image_url?: string | null
          link_title?: string | null
          link_url?: string | null
          name: string
          project_url?: string | null
          tags?: string[] | null
          technologies?: string[] | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          additional_images?: string[] | null
          category?: string | null
          content_type?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          image_url?: string | null
          link_title?: string | null
          link_url?: string | null
          name?: string
          project_url?: string | null
          tags?: string[] | null
          technologies?: string[] | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          auth_provider: string | null
          avatar_url: string | null
          banner_url: string | null
          bio: string | null
          card_font: string | null
          card_theme: string | null
          city: string | null
          company_name: string | null
          connection_count: number | null
          country: string | null
          cover_photo_url: string | null
          created_at: string
          education: Json | null
          email: string | null
          embedding: string | null
          experience: Json | null
          experience_level: string | null
          full_name: string
          github_url: string | null
          headline: string | null
          id: string
          industry: string | null
          instagram_url: string | null
          intelligence_advanced: Json | null
          intelligence_automation: Json | null
          intelligence_brand: Json | null
          intelligence_design: Json | null
          intelligence_domain: Json | null
          intelligence_functional: Json | null
          intelligence_identity: Json | null
          intelligence_purpose: Json | null
          interests: string[] | null
          is_active: boolean | null
          is_premium: boolean | null
          is_profile_complete: boolean | null
          is_public: boolean | null
          is_verified: boolean | null
          job_title: string | null
          last_active_at: string | null
          linkedin_url: string | null
          location_coordinates: unknown
          looking_for: string[] | null
          onboarding_data: Json | null
          onboarding_step: number | null
          phone: string | null
          portfolio_url: string | null
          primary_field: string | null
          professional_category: string | null
          projects: Json | null
          resume_url: string | null
          skills: string[] | null
          twitter_url: string | null
          updated_at: string
          username: string | null
          view_count: number | null
          website_url: string | null
          working_goal: string | null
          years_of_experience: number | null
        }
        Insert: {
          auth_provider?: string | null
          avatar_url?: string | null
          banner_url?: string | null
          bio?: string | null
          card_font?: string | null
          card_theme?: string | null
          city?: string | null
          company_name?: string | null
          connection_count?: number | null
          country?: string | null
          cover_photo_url?: string | null
          created_at?: string
          education?: Json | null
          email?: string | null
          embedding?: string | null
          experience?: Json | null
          experience_level?: string | null
          full_name?: string
          github_url?: string | null
          headline?: string | null
          id: string
          industry?: string | null
          instagram_url?: string | null
          intelligence_advanced?: Json | null
          intelligence_automation?: Json | null
          intelligence_brand?: Json | null
          intelligence_design?: Json | null
          intelligence_domain?: Json | null
          intelligence_functional?: Json | null
          intelligence_identity?: Json | null
          intelligence_purpose?: Json | null
          interests?: string[] | null
          is_active?: boolean | null
          is_premium?: boolean | null
          is_profile_complete?: boolean | null
          is_public?: boolean | null
          is_verified?: boolean | null
          job_title?: string | null
          last_active_at?: string | null
          linkedin_url?: string | null
          location_coordinates?: unknown
          looking_for?: string[] | null
          onboarding_data?: Json | null
          onboarding_step?: number | null
          phone?: string | null
          portfolio_url?: string | null
          primary_field?: string | null
          professional_category?: string | null
          projects?: Json | null
          resume_url?: string | null
          skills?: string[] | null
          twitter_url?: string | null
          updated_at?: string
          username?: string | null
          view_count?: number | null
          website_url?: string | null
          working_goal?: string | null
          years_of_experience?: number | null
        }
        Update: {
          auth_provider?: string | null
          avatar_url?: string | null
          banner_url?: string | null
          bio?: string | null
          card_font?: string | null
          card_theme?: string | null
          city?: string | null
          company_name?: string | null
          connection_count?: number | null
          country?: string | null
          cover_photo_url?: string | null
          created_at?: string
          education?: Json | null
          email?: string | null
          embedding?: string | null
          experience?: Json | null
          experience_level?: string | null
          full_name?: string
          github_url?: string | null
          headline?: string | null
          id?: string
          industry?: string | null
          instagram_url?: string | null
          intelligence_advanced?: Json | null
          intelligence_automation?: Json | null
          intelligence_brand?: Json | null
          intelligence_design?: Json | null
          intelligence_domain?: Json | null
          intelligence_functional?: Json | null
          intelligence_identity?: Json | null
          intelligence_purpose?: Json | null
          interests?: string[] | null
          is_active?: boolean | null
          is_premium?: boolean | null
          is_profile_complete?: boolean | null
          is_public?: boolean | null
          is_verified?: boolean | null
          job_title?: string | null
          last_active_at?: string | null
          linkedin_url?: string | null
          location_coordinates?: unknown
          looking_for?: string[] | null
          onboarding_data?: Json | null
          onboarding_step?: number | null
          phone?: string | null
          portfolio_url?: string | null
          primary_field?: string | null
          professional_category?: string | null
          projects?: Json | null
          resume_url?: string | null
          skills?: string[] | null
          twitter_url?: string | null
          updated_at?: string
          username?: string | null
          view_count?: number | null
          website_url?: string | null
          working_goal?: string | null
          years_of_experience?: number | null
        }
        Relationships: []
      }
      services: {
        Row: {
          created_at: string | null
          description: string | null
          id: string
          image_url: string | null
          name: string
          price: string | null
          updated_at: string | null
          user_id: string | null
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string
          image_url?: string | null
          name: string
          price?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string
          image_url?: string | null
          name?: string
          price?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      testimonials: {
        Row: {
          client_image_url: string | null
          client_name: string
          created_at: string | null
          id: string
          testimonial_text: string
          updated_at: string | null
          user_id: string | null
        }
        Insert: {
          client_image_url?: string | null
          client_name: string
          created_at?: string | null
          id?: string
          testimonial_text: string
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          client_image_url?: string | null
          client_name?: string
          created_at?: string | null
          id?: string
          testimonial_text?: string
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      user_devices: {
        Row: {
          created_at: string | null
          device_name: string | null
          device_type: string | null
          id: string
          last_active: string | null
          token: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          device_name?: string | null
          device_type?: string | null
          id?: string
          last_active?: string | null
          token: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          device_name?: string | null
          device_type?: string | null
          id?: string
          last_active?: string | null
          token?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_devices_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_settings: {
        Row: {
          ai_permissions: Json | null
          email_enabled: boolean | null
          profile_visibility: string | null
          push_enabled: boolean | null
          theme: string | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          ai_permissions?: Json | null
          email_enabled?: boolean | null
          profile_visibility?: string | null
          push_enabled?: boolean | null
          theme?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          ai_permissions?: Json | null
          email_enabled?: boolean | null
          profile_visibility?: string | null
          push_enabled?: boolean | null
          theme?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      work_experiences: {
        Row: {
          company_name: string
          created_at: string | null
          description: string | null
          duration: string | null
          id: string
          role: string
          updated_at: string | null
          user_id: string | null
        }
        Insert: {
          company_name: string
          created_at?: string | null
          description?: string | null
          duration?: string | null
          id?: string
          role: string
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          company_name?: string
          created_at?: string | null
          description?: string | null
          duration?: string | null
          id?: string
          role?: string
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      get_user_preferences: { Args: Record<string, any>; Returns: any };
      update_user_settings: { Args: Record<string, any>; Returns: any };
      update_theme_preferences: { Args: Record<string, any>; Returns: any };
      get_connection_status_bidirectional: { Args: Record<string, any>; Returns: any };
      send_connection_request: { Args: Record<string, any>; Returns: any };
      accept_connection_request: { Args: Record<string, any>; Returns: any };
      disconnect_user: { Args: Record<string, any>; Returns: any };
      instant_connect: { Args: Record<string, any>; Returns: any };
      create_event_payment_order: { Args: Record<string, any>; Returns: any };
      verify_payment: { Args: Record<string, any>; Returns: any };
      get_payment_history: { Args: Record<string, any>; Returns: any };
      get_notification_preferences: { Args: Record<string, any>; Returns: any };
      update_notification_preferences: { Args: Record<string, any>; Returns: any };
      get_organizer_dashboard: { Args: Record<string, any>; Returns: any };
      get_event_analytics: { Args: Record<string, any>; Returns: any };
      get_event_attendees: { Args: Record<string, any>; Returns: any };
      assign_event_role: { Args: Record<string, any>; Returns: any };
      get_user_event_role: { Args: Record<string, any>; Returns: any };
      get_event_details: { Args: Record<string, any>; Returns: any };
      register_with_payment: { Args: Record<string, any>; Returns: any };
      register_for_event: { Args: Record<string, any>; Returns: any };
      scan_event_qr: { Args: Record<string, any>; Returns: any };
      check_registration_status: { Args: Record<string, any>; Returns: any };
      get_my_tickets: { Args: Record<string, any>; Returns: any };
      get_pending_staff_invites: { Args: Record<string, any>; Returns: any };
      get_my_staff_roles: { Args: Record<string, any>; Returns: any };
      respond_staff_invite: { Args: Record<string, any>; Returns: any };
      invite_event_staff: { Args: Record<string, any>; Returns: any };
      remove_event_staff: { Args: Record<string, any>; Returns: any };
      increment_scan_count: { Args: Record<string, any>; Returns: any };
      accept_connection: { Args: { request_id: string }; Returns: undefined }
      add_event_media: {
        Args: {
          p_description?: string
          p_duration_seconds?: number
          p_event_id: string
          p_is_featured?: boolean
          p_media_type: string
          p_media_url: string
          p_thumbnail_url?: string
          p_title?: string
        }
        Returns: any
      }
      add_portfolio_item: {
        Args: {
          p_additional_images?: string[]
          p_content_type: string
          p_description?: string
          p_image_url?: string
          p_link_title?: string
          p_link_url?: string
          p_tags?: string[]
          p_title: string
        }
        Returns: any
      }
      cancel_event_and_notify: { Args: { p_event_id: string }; Returns: any }
      get_event_permissions: { Args: { p_event_id: string }; Returns: any }
      get_event_staff: { Args: { p_event_id: string }; Returns: any }
      get_user_portfolio: { Args: { p_user_id: string }; Returns: any }
      register_push_token: {
        Args: { p_device_name: string; p_device_type: string; p_token: string }
        Returns: undefined
      }
      show_limit: { Args: never; Returns: number }
      show_trgm: { Args: { "": string }; Returns: string[] }
      unregister_push_token: { Args: { p_token: string }; Returns: undefined }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
  | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
  ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
    DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
  : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
    DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
  ? R
  : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
    DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] &
    DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
  ? R
  : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
  | keyof DefaultSchema["Tables"]
  | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
  ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
  : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
    Insert: infer I
  }
  ? I
  : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
    Insert: infer I
  }
  ? I
  : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
  | keyof DefaultSchema["Tables"]
  | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
  ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
  : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
    Update: infer U
  }
  ? U
  : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
    Update: infer U
  }
  ? U
  : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
  | keyof DefaultSchema["Enums"]
  | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
  ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
  : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
  | keyof DefaultSchema["CompositeTypes"]
  | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
  ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
  : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const

