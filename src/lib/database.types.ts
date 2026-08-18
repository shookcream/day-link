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
          room_id: string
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
          room_id: string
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
          room_id?: string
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
          id: string
          name: string
        }
        Insert: {
          code: string
          created_at?: string
          id?: string
          name?: string
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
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
