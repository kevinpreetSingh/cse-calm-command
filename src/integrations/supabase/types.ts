export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      attendance: {
        Row: {
          attendance_date: string
          class_schedule_id: string
          created_at: string
          end_time: string
          id: string
          notes: string | null
          reminder_sent_1h: boolean
          start_time: string
          status: Database["public"]["Enums"]["attendance_status"]
          subject_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          attendance_date: string
          class_schedule_id: string
          created_at?: string
          end_time: string
          id?: string
          notes?: string | null
          reminder_sent_1h?: boolean
          start_time: string
          status?: Database["public"]["Enums"]["attendance_status"]
          subject_id: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          attendance_date?: string
          class_schedule_id?: string
          created_at?: string
          end_time?: string
          id?: string
          notes?: string | null
          reminder_sent_1h?: boolean
          start_time?: string
          status?: Database["public"]["Enums"]["attendance_status"]
          subject_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_class_schedule_id_fkey"
            columns: ["class_schedule_id"]
            isOneToOne: false
            referencedRelation: "class_schedule"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      class_note_attachments: {
        Row: {
          attendance_id: string
          class_notes_id: string
          created_at: string
          file_name: string
          file_size: number | null
          file_url: string
          id: string
          mime_type: string | null
          user_id: string
        }
        Insert: {
          attendance_id: string
          class_notes_id: string
          created_at?: string
          file_name: string
          file_size?: number | null
          file_url: string
          id?: string
          mime_type?: string | null
          user_id?: string
        }
        Update: {
          attendance_id?: string
          class_notes_id?: string
          created_at?: string
          file_name?: string
          file_size?: number | null
          file_url?: string
          id?: string
          mime_type?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_note_attachments_attendance_id_fkey"
            columns: ["attendance_id"]
            isOneToOne: false
            referencedRelation: "attendance"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_note_attachments_class_notes_id_fkey"
            columns: ["class_notes_id"]
            isOneToOne: false
            referencedRelation: "class_notes"
            referencedColumns: ["id"]
          },
        ]
      }
      class_notes: {
        Row: {
          attendance_id: string
          class_schedule_id: string
          content: string
          created_at: string
          date: string
          id: string
          subject_id: string
          updated_at: string
          user_id: string
          work_type: Database["public"]["Enums"]["class_work_type"]
        }
        Insert: {
          attendance_id: string
          class_schedule_id: string
          content?: string
          created_at?: string
          date: string
          id?: string
          subject_id: string
          updated_at?: string
          user_id?: string
          work_type: Database["public"]["Enums"]["class_work_type"]
        }
        Update: {
          attendance_id?: string
          class_schedule_id?: string
          content?: string
          created_at?: string
          date?: string
          id?: string
          subject_id?: string
          updated_at?: string
          user_id?: string
          work_type?: Database["public"]["Enums"]["class_work_type"]
        }
        Relationships: [
          {
            foreignKeyName: "class_notes_attendance_id_fkey"
            columns: ["attendance_id"]
            isOneToOne: true
            referencedRelation: "attendance"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_notes_class_schedule_id_fkey"
            columns: ["class_schedule_id"]
            isOneToOne: false
            referencedRelation: "class_schedule"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_notes_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      class_schedule: {
        Row: {
          active: boolean
          day_order: number
          end_time: string
          id: string
          period: number
          session_type: string
          source_entry: string | null
          start_time: string
          subgroup: string
          subject_id: string
          weekday: string
        }
        Insert: {
          active?: boolean
          day_order: number
          end_time: string
          id?: string
          period: number
          session_type?: string
          source_entry?: string | null
          start_time: string
          subgroup?: string
          subject_id: string
          weekday: string
        }
        Update: {
          active?: boolean
          day_order?: number
          end_time?: string
          id?: string
          period?: number
          session_type?: string
          source_entry?: string | null
          start_time?: string
          subgroup?: string
          subject_id?: string
          weekday?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_schedule_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      cron_tokens: {
        Row: {
          name: string
          token: string
        }
        Insert: {
          name: string
          token: string
        }
        Update: {
          name?: string
          token?: string
        }
        Relationships: []
      }
      lab_tasks: {
        Row: {
          id: string
          status: Database["public"]["Enums"]["progress_status"]
          subject_id: string
          task_number: number
          title: string
        }
        Insert: {
          id?: string
          status?: Database["public"]["Enums"]["progress_status"]
          subject_id: string
          task_number: number
          title: string
        }
        Update: {
          id?: string
          status?: Database["public"]["Enums"]["progress_status"]
          subject_id?: string
          task_number?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "lab_tasks_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      notes: {
        Row: {
          created_at: string
          description: string | null
          file_url: string | null
          id: string
          resource_type: Database["public"]["Enums"]["resource_type"]
          subject_id: string | null
          title: string
          topic: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          file_url?: string | null
          id?: string
          resource_type?: Database["public"]["Enums"]["resource_type"]
          subject_id?: string | null
          title: string
          topic?: string | null
          user_id?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          file_url?: string | null
          id?: string
          resource_type?: Database["public"]["Enums"]["resource_type"]
          subject_id?: string | null
          title?: string
          topic?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notes_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          user_id: string
        }
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          user_id?: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          user_id?: string
        }
        Relationships: []
      }
      settings: {
        Row: {
          created_at: string
          id: string
          subgroup: string
          timezone: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          subgroup?: string
          timezone?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          subgroup?: string
          timezone?: string
          user_id?: string
        }
        Relationships: []
      }
      subjects: {
        Row: {
          active: boolean
          code: string | null
          created_at: string
          credits: number | null
          id: string
          name: string
          target_attendance_percentage: number
          type: Database["public"]["Enums"]["subject_type"]
        }
        Insert: {
          active?: boolean
          code?: string | null
          created_at?: string
          credits?: number | null
          id?: string
          name: string
          target_attendance_percentage?: number
          type: Database["public"]["Enums"]["subject_type"]
        }
        Update: {
          active?: boolean
          code?: string | null
          created_at?: string
          credits?: number | null
          id?: string
          name?: string
          target_attendance_percentage?: number
          type?: Database["public"]["Enums"]["subject_type"]
        }
        Relationships: []
      }
      syllabus_topics: {
        Row: {
          id: string
          notes: string | null
          order_index: number
          status: Database["public"]["Enums"]["progress_status"]
          subject_id: string
          topic: string
          unit_module: string
        }
        Insert: {
          id?: string
          notes?: string | null
          order_index: number
          status?: Database["public"]["Enums"]["progress_status"]
          subject_id: string
          topic: string
          unit_module: string
        }
        Update: {
          id?: string
          notes?: string | null
          order_index?: number
          status?: Database["public"]["Enums"]["progress_status"]
          subject_id?: string
          topic?: string
          unit_module?: string
        }
        Relationships: [
          {
            foreignKeyName: "syllabus_topics_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      task_attachments: {
        Row: {
          created_at: string
          file_name: string
          file_size: number | null
          file_url: string
          id: string
          mime_type: string | null
          task_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          file_name: string
          file_size?: number | null
          file_url: string
          id?: string
          mime_type?: string | null
          task_id: string
          user_id?: string
        }
        Update: {
          created_at?: string
          file_name?: string
          file_size?: number | null
          file_url?: string
          id?: string
          mime_type?: string | null
          task_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_attachments_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          created_at: string
          due_date: string
          due_time: string | null
          id: string
          notes: string | null
          reminder_sent_24h: boolean
          status: Database["public"]["Enums"]["task_status"]
          subject_id: string | null
          title: string
          type: Database["public"]["Enums"]["task_type"]
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          due_date: string
          due_time?: string | null
          id?: string
          notes?: string | null
          reminder_sent_24h?: boolean
          status?: Database["public"]["Enums"]["task_status"]
          subject_id?: string | null
          title: string
          type?: Database["public"]["Enums"]["task_type"]
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          due_date?: string
          due_time?: string | null
          id?: string
          notes?: string | null
          reminder_sent_24h?: boolean
          status?: Database["public"]["Enums"]["task_status"]
          subject_id?: string | null
          title?: string
          type?: Database["public"]["Enums"]["task_type"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      user_lab_progress: {
        Row: {
          id: string
          lab_task_id: string
          status: Database["public"]["Enums"]["progress_status"]
          updated_at: string
          user_id: string
        }
        Insert: {
          id?: string
          lab_task_id: string
          status?: Database["public"]["Enums"]["progress_status"]
          updated_at?: string
          user_id?: string
        }
        Update: {
          id?: string
          lab_task_id?: string
          status?: Database["public"]["Enums"]["progress_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_lab_progress_lab_task_id_fkey"
            columns: ["lab_task_id"]
            isOneToOne: false
            referencedRelation: "lab_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      user_subject_targets: {
        Row: {
          id: string
          subject_id: string
          target: number
          updated_at: string
          user_id: string
        }
        Insert: {
          id?: string
          subject_id: string
          target?: number
          updated_at?: string
          user_id?: string
        }
        Update: {
          id?: string
          subject_id?: string
          target?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_subject_targets_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      user_syllabus_progress: {
        Row: {
          id: string
          status: Database["public"]["Enums"]["progress_status"]
          syllabus_topic_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          id?: string
          status?: Database["public"]["Enums"]["progress_status"]
          syllabus_topic_id: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          id?: string
          status?: Database["public"]["Enums"]["progress_status"]
          syllabus_topic_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_syllabus_progress_syllabus_topic_id_fkey"
            columns: ["syllabus_topic_id"]
            isOneToOne: false
            referencedRelation: "syllabus_topics"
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
      attendance_status: "Unmarked" | "Present" | "Absent" | "No Class"
      class_work_type: "CW" | "LW"
      progress_status: "Not Started" | "In Progress" | "Completed" | "Revised"
      resource_type:
        | "PDF"
        | "Class Notes"
        | "Handwritten"
        | "Assignment"
        | "Reference"
      subject_type: "Theory" | "Lab" | "Humanities"
      task_status: "Pending" | "Done"
      task_type: "Assignment" | "Exam"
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      attendance_status: ["Unmarked", "Present", "Absent", "No Class"],
      class_work_type: ["CW", "LW"],
      progress_status: ["Not Started", "In Progress", "Completed", "Revised"],
      resource_type: [
        "PDF",
        "Class Notes",
        "Handwritten",
        "Assignment",
        "Reference",
      ],
      subject_type: ["Theory", "Lab", "Humanities"],
      task_status: ["Pending", "Done"],
      task_type: ["Assignment", "Exam"],
    },
  },
} as const
