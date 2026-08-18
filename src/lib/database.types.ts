export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "14.15"
  }
  public: {
    Tables: {
      calendar_notes: {
        Row: {
          author_id: string | null
          author_name: string | null
          created_at: string
          date: string
          end_time: string | null
          id: string
          room_id: string | null
          start_time: string | null
          text: string
        }
        Insert: {
          author_id?: string | null
          author_name?: string | null
          created_at?: string
          date: string
          end_time?: string | null
          id?: string
          room_id?: string | null
          start_time?: string | null
          text: string
        }
        Update: {
          author_id?: string | null
          author_name?: string | null
          created_at?: string
          date?: string
          end_time?: string | null
          id?: string
          room_id?: string | null
          start_time?: string | null
          text?: string
        }
        Relationships: [
          {
            foreignKeyName: "calendar_notes_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      rooms: {
        Row: {
          code: string
          created_at: string
          created_by: string | null
          id: string
          name: string
        }
        Insert: {
          code: string
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
        }
        Relationships: []
      }
      room_members: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          role: string
          room_id: string
          user_id: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          role?: string
          room_id: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          role?: string
          room_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "room_members_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}
