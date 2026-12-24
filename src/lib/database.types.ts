
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "admission_statuses": {
                  Row: {
                    "category": string,"college_id": string,"id": string,"is_active": boolean,"name": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "category"?: string,"college_id": string,"id"?: string,"is_active"?: boolean,"name": string,"sort_order": number
                  }
                  Update: {
                    "category"?: string,"college_id"?: string,"id"?: string,"is_active"?: boolean,"name"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "admission_statuses_college_id_fkey"
      columns: ["college_id"]
isOneToOne: false
      referencedRelation: "colleges"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "admission_statuses_college_id_fkey"
      columns: ["college_id"]
isOneToOne: false
      referencedRelation: "platform_college_list"
      referencedColumns: ["id"]
    }
                  ]
                },"branding_properties": {
                  Row: {
                    "about_text": string | null,"achievements_text": string | null,"brochure_path": string | null,"college_display_name": string | null,"college_id": string,"fee_structure_path": string | null,"header_tagline": string | null,"id": string,"link_code": string,"logo_path": string | null,"theme_preset": string,"updated_at": string,"website_url": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "about_text"?: string | null,"achievements_text"?: string | null,"brochure_path"?: string | null,"college_display_name"?: string | null,"college_id": string,"fee_structure_path"?: string | null,"header_tagline"?: string | null,"id"?: string,"link_code"?: string,"logo_path"?: string | null,"theme_preset"?: string,"updated_at"?: string,"website_url"?: string | null
                  }
                  Update: {
                    "about_text"?: string | null,"achievements_text"?: string | null,"brochure_path"?: string | null,"college_display_name"?: string | null,"college_id"?: string,"fee_structure_path"?: string | null,"header_tagline"?: string | null,"id"?: string,"link_code"?: string,"logo_path"?: string | null,"theme_preset"?: string,"updated_at"?: string,"website_url"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "branding_properties_college_id_fkey"
      columns: ["college_id"]
isOneToOne: true
      referencedRelation: "colleges"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "branding_properties_college_id_fkey"
      columns: ["college_id"]
isOneToOne: true
      referencedRelation: "platform_college_list"
      referencedColumns: ["id"]
    }
                  ]
                },"college_contacts": {
                  Row: {
                    "college_id": string,"created_at": string,"designation": string | null,"email": string | null,"id": string,"name": string,"phone": string | null,"receives_daily_report": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "college_id": string,"created_at"?: string,"designation"?: string | null,"email"?: string | null,"id"?: string,"name": string,"phone"?: string | null,"receives_daily_report"?: boolean
                  }
                  Update: {
                    "college_id"?: string,"created_at"?: string,"designation"?: string | null,"email"?: string | null,"id"?: string,"name"?: string,"phone"?: string | null,"receives_daily_report"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "college_contacts_college_id_fkey"
      columns: ["college_id"]
isOneToOne: false
      referencedRelation: "colleges"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "college_contacts_college_id_fkey"
      columns: ["college_id"]
isOneToOne: false
      referencedRelation: "platform_college_list"
      referencedColumns: ["id"]
    }
                  ]
                },"college_courses": {
                  Row: {
                    "college_id": string,"course_name": string,"created_at": string,"id": string,"is_active": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "college_id": string,"course_name": string,"created_at"?: string,"id"?: string,"is_active"?: boolean
                  }
                  Update: {
                    "college_id"?: string,"course_name"?: string,"created_at"?: string,"id"?: string,"is_active"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "college_courses_college_id_fkey"
      columns: ["college_id"]
isOneToOne: false
      referencedRelation: "colleges"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "college_courses_college_id_fkey"
      columns: ["college_id"]
isOneToOne: false
      referencedRelation: "platform_college_list"
      referencedColumns: ["id"]
    }
                  ]
                },"colleges": {
                  Row: {
                    "address": string | null,"admission_year": number,"auth_user_id": string | null,"code_prefix": string | null,"college_strength": number | null,"created_at": string,"email": string | null,"expected_leads": number | null,"follow_up_interval_days": number,"has_hostel": boolean,"has_transport": boolean,"id": string,"login_id": string | null,"maps_url": string | null,"must_change_password": boolean,"name": string,"next_follow_up_seq": number,"next_lead_seq": number,"onboarding_step": number,"phone": string | null,"status": string,"target_admissions": number | null,"total_staff": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"admission_year"?: number,"auth_user_id"?: string | null,"code_prefix"?: string | null,"college_strength"?: number | null,"created_at"?: string,"email"?: string | null,"expected_leads"?: number | null,"follow_up_interval_days"?: number,"has_hostel"?: boolean,"has_transport"?: boolean,"id"?: string,"login_id"?: string | null,"maps_url"?: string | null,"must_change_password"?: boolean,"name": string,"next_follow_up_seq"?: number,"next_lead_seq"?: number,"onboarding_step"?: number,"phone"?: string | null,"status"?: string,"target_admissions"?: number | null,"total_staff"?: number | null
                  }
                  Update: {
                    "address"?: string | null,"admission_year"?: number,"auth_user_id"?: string | null,"code_prefix"?: string | null,"college_strength"?: number | null,"created_at"?: string,"email"?: string | null,"expected_leads"?: number | null,"follow_up_interval_days"?: number,"has_hostel"?: boolean,"has_transport"?: boolean,"id"?: string,"login_id"?: string | null,"maps_url"?: string | null,"must_change_password"?: boolean,"name"?: string,"next_follow_up_seq"?: number,"next_lead_seq"?: number,"onboarding_step"?: number,"phone"?: string | null,"status"?: string,"target_admissions"?: number | null,"total_staff"?: number | null
                  }
                  Relationships: [
                    
                  ]
                },"course_batches": {
                  Row: {
                    "batch_name": string,"college_id": string,"course_id": string,"created_at": string,"id": string,"is_active": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "batch_name": string,"college_id": string,"course_id": string,"created_at"?: string,"id"?: string,"is_active"?: boolean
                  }
                  Update: {
                    "batch_name"?: string,"college_id"?: string,"course_id"?: string,"created_at"?: string,"id"?: string,"is_active"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "course_batches_college_id_course_id_fkey"
      columns: ["college_id","course_id"]
isOneToOne: false
      referencedRelation: "college_courses"
      referencedColumns: ["college_id","id"]
    },{
      foreignKeyName: "course_batches_college_id_fkey"
      columns: ["college_id"]
isOneToOne: false
      referencedRelation: "colleges"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "course_batches_college_id_fkey"
      columns: ["college_id"]
isOneToOne: false
      referencedRelation: "platform_college_list"
      referencedColumns: ["id"]
    }
                  ]
                },"daily_reports": {
                  Row: {
                    "college_id": string,"error": string | null,"id": string,"recipients": (string)[],"report_date": string,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "college_id": string,"error"?: string | null,"id"?: string,"recipients"?: (string)[],"report_date": string,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "college_id"?: string,"error"?: string | null,"id"?: string,"recipients"?: (string)[],"report_date"?: string,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "daily_reports_college_id_fkey"
      columns: ["college_id"]
isOneToOne: false
      referencedRelation: "colleges"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "daily_reports_college_id_fkey"
      columns: ["college_id"]
isOneToOne: false
      referencedRelation: "platform_college_list"
      referencedColumns: ["id"]
    }
                  ]
                },"data_transfers": {
                  Row: {
                    "college_id": string,"created_at": string,"direction": string,"done_by": string,"file_name": string,"id": string,"row_count": number,"row_errors": Json | null,"skipped_count": number
                  }
                  ComputedFields: never
                  Insert: {
                    "college_id": string,"created_at"?: string,"direction": string,"done_by": string,"file_name": string,"id"?: string,"row_count"?: number,"row_errors"?: Json | null,"skipped_count"?: number
                  }
                  Update: {
                    "college_id"?: string,"created_at"?: string,"direction"?: string,"done_by"?: string,"file_name"?: string,"id"?: string,"row_count"?: number,"row_errors"?: Json | null,"skipped_count"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "data_transfers_college_id_done_by_fkey"
      columns: ["college_id","done_by"]
isOneToOne: false
      referencedRelation: "professors"
      referencedColumns: ["college_id","id"]
    },{
      foreignKeyName: "data_transfers_college_id_fkey"
      columns: ["college_id"]
isOneToOne: false
      referencedRelation: "colleges"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "data_transfers_college_id_fkey"
      columns: ["college_id"]
isOneToOne: false
      referencedRelation: "platform_college_list"
      referencedColumns: ["id"]
    }
                  ]
                },"follow_ups": {
                  Row: {
                    "assigned_to": string,"channel": string | null,"college_id": string,"completed_at": string | null,"completed_by": string | null,"created_at": string,"due_on": string,"follow_up_number": string,"id": string,"lead_id": string,"notes": string | null,"status": string,"type": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assigned_to": string,"channel"?: string | null,"college_id": string,"completed_at"?: string | null,"completed_by"?: string | null,"created_at"?: string,"due_on": string,"follow_up_number": string,"id"?: string,"lead_id": string,"notes"?: string | null,"status"?: string,"type": string,"updated_at"?: string
                  }
                  Update: {
                    "assigned_to"?: string,"channel"?: string | null,"college_id"?: string,"completed_at"?: string | null,"completed_by"?: string | null,"created_at"?: string,"due_on"?: string,"follow_up_number"?: string,"id"?: string,"lead_id"?: string,"notes"?: string | null,"status"?: string,"type"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "follow_ups_college_id_assigned_to_fkey"
      columns: ["college_id","assigned_to"]
isOneToOne: false
      referencedRelation: "professors"
      referencedColumns: ["college_id","id"]
    },{
      foreignKeyName: "follow_ups_college_id_completed_by_fkey"
      columns: ["college_id","completed_by"]
isOneToOne: false
      referencedRelation: "professors"
      referencedColumns: ["college_id","id"]
    },{
      foreignKeyName: "follow_ups_college_id_fkey"
      columns: ["college_id"]
isOneToOne: false
      referencedRelation: "colleges"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "follow_ups_college_id_fkey"
      columns: ["college_id"]
isOneToOne: false
      referencedRelation: "platform_college_list"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "follow_ups_college_id_lead_id_fkey"
      columns: ["college_id","lead_id"]
isOneToOne: false
      referencedRelation: "leads"
      referencedColumns: ["college_id","id"]
    }
                  ]
                },"lead_history": {
                  Row: {
                    "changed_at": string,"changed_by": string | null,"college_id": string,"field_name": string,"id": number,"lead_id": string,"new_id": string | null,"new_value": string | null,"old_id": string | null,"old_value": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "changed_at"?: string,"changed_by"?: string | null,"college_id": string,"field_name": string,"id"?: never,"lead_id": string,"new_id"?: string | null,"new_value"?: string | null,"old_id"?: string | null,"old_value"?: string | null
                  }
                  Update: {
                    "changed_at"?: string,"changed_by"?: string | null,"college_id"?: string,"field_name"?: string,"id"?: never,"lead_id"?: string,"new_id"?: string | null,"new_value"?: string | null,"old_id"?: string | null,"old_value"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "lead_history_college_id_changed_by_fkey"
      columns: ["college_id","changed_by"]
isOneToOne: false
      referencedRelation: "professors"
      referencedColumns: ["college_id","id"]
    },{
      foreignKeyName: "lead_history_college_id_fkey"
      columns: ["college_id"]
isOneToOne: false
      referencedRelation: "colleges"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lead_history_college_id_fkey"
      columns: ["college_id"]
isOneToOne: false
      referencedRelation: "platform_college_list"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lead_history_college_id_lead_id_fkey"
      columns: ["college_id","lead_id"]
isOneToOne: false
      referencedRelation: "leads"
      referencedColumns: ["college_id","id"]
    }
                  ]
                },"leads": {
                  Row: {
                    "admission_year": number,"assigned_to": string,"batch_id": string | null,"closed_at": string | null,"college_id": string,"course_id": string,"created_at": string,"deleted_at": string | null,"enrolled_by": string,"first_note": string | null,"id": string,"import_id": string | null,"is_high_priority": boolean,"lead_number": string,"lost_reason": string | null,"messages_paused_at": string | null,"source": string,"status_id": string,"student_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "admission_year": number,"assigned_to": string,"batch_id"?: string | null,"closed_at"?: string | null,"college_id": string,"course_id": string,"created_at"?: string,"deleted_at"?: string | null,"enrolled_by": string,"first_note"?: string | null,"id"?: string,"import_id"?: string | null,"is_high_priority"?: boolean,"lead_number": string,"lost_reason"?: string | null,"messages_paused_at"?: string | null,"source": string,"status_id": string,"student_id": string,"updated_at"?: string
                  }
                  Update: {
                    "admission_year"?: number,"assigned_to"?: string,"batch_id"?: string | null,"closed_at"?: string | null,"college_id"?: string,"course_id"?: string,"created_at"?: string,"deleted_at"?: string | null,"enrolled_by"?: string,"first_note"?: string | null,"id"?: string,"import_id"?: string | null,"is_high_priority"?: boolean,"lead_number"?: string,"lost_reason"?: string | null,"messages_paused_at"?: string | null,"source"?: string,"status_id"?: string,"student_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "leads_college_id_assigned_to_fkey"
      columns: ["college_id","assigned_to"]
isOneToOne: false
      referencedRelation: "professors"
      referencedColumns: ["college_id","id"]
    },{
      foreignKeyName: "leads_college_id_course_id_batch_id_fkey"
      columns: ["college_id","course_id","batch_id"]
isOneToOne: false
      referencedRelation: "course_batches"
      referencedColumns: ["college_id","course_id","id"]
    },{
      foreignKeyName: "leads_college_id_course_id_fkey"
      columns: ["college_id","course_id"]
isOneToOne: false
      referencedRelation: "college_courses"
      referencedColumns: ["college_id","id"]
    },{
      foreignKeyName: "leads_college_id_enrolled_by_fkey"
      columns: ["college_id","enrolled_by"]
isOneToOne: false
      referencedRelation: "professors"
      referencedColumns: ["college_id","id"]
    },{
      foreignKeyName: "leads_college_id_fkey"
      columns: ["college_id"]
isOneToOne: false
      referencedRelation: "colleges"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "leads_college_id_fkey"
      columns: ["college_id"]
isOneToOne: false
      referencedRelation: "platform_college_list"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "leads_college_id_import_id_fkey"
      columns: ["college_id","import_id"]
isOneToOne: false
      referencedRelation: "data_transfers"
      referencedColumns: ["college_id","id"]
    },{
      foreignKeyName: "leads_college_id_status_id_fkey"
      columns: ["college_id","status_id"]
isOneToOne: false
      referencedRelation: "admission_statuses"
      referencedColumns: ["college_id","id"]
    },{
      foreignKeyName: "leads_college_id_student_id_fkey"
      columns: ["college_id","student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["college_id","id"]
    }
                  ]
                },"message_schedule_steps": {
                  Row: {
                    "college_id": string,"day_offset": number,"id": string,"is_active": boolean,"template_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "college_id": string,"day_offset": number,"id"?: string,"is_active"?: boolean,"template_id": string
                  }
                  Update: {
                    "college_id"?: string,"day_offset"?: number,"id"?: string,"is_active"?: boolean,"template_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "message_schedule_steps_college_id_fkey"
      columns: ["college_id"]
isOneToOne: false
      referencedRelation: "colleges"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "message_schedule_steps_college_id_fkey"
      columns: ["college_id"]
isOneToOne: false
      referencedRelation: "platform_college_list"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "message_schedule_steps_college_id_template_id_fkey"
      columns: ["college_id","template_id"]
isOneToOne: false
      referencedRelation: "message_templates"
      referencedColumns: ["college_id","id"]
    }
                  ]
                },"message_templates": {
                  Row: {
                    "attach_brochure": boolean,"attach_fees": boolean,"body": string,"college_id": string,"created_at": string,"id": string,"is_active": boolean,"language": string,"name": string,"purpose": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attach_brochure"?: boolean,"attach_fees"?: boolean,"body": string,"college_id": string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"language"?: string,"name": string,"purpose": string
                  }
                  Update: {
                    "attach_brochure"?: boolean,"attach_fees"?: boolean,"body"?: string,"college_id"?: string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"language"?: string,"name"?: string,"purpose"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "message_templates_college_id_fkey"
      columns: ["college_id"]
isOneToOne: false
      referencedRelation: "colleges"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "message_templates_college_id_fkey"
      columns: ["college_id"]
isOneToOne: false
      referencedRelation: "platform_college_list"
      referencedColumns: ["id"]
    }
                  ]
                },"messages": {
                  Row: {
                    "body": string | null,"college_id": string,"created_at": string,"due_on": string,"id": string,"lead_id": string,"phone": string | null,"schedule_step_id": string | null,"sent_at": string | null,"sent_by": string | null,"status": string,"template_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string | null,"college_id": string,"created_at"?: string,"due_on": string,"id"?: string,"lead_id": string,"phone"?: string | null,"schedule_step_id"?: string | null,"sent_at"?: string | null,"sent_by"?: string | null,"status"?: string,"template_id": string
                  }
                  Update: {
                    "body"?: string | null,"college_id"?: string,"created_at"?: string,"due_on"?: string,"id"?: string,"lead_id"?: string,"phone"?: string | null,"schedule_step_id"?: string | null,"sent_at"?: string | null,"sent_by"?: string | null,"status"?: string,"template_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "messages_college_id_fkey"
      columns: ["college_id"]
isOneToOne: false
      referencedRelation: "colleges"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_college_id_fkey"
      columns: ["college_id"]
isOneToOne: false
      referencedRelation: "platform_college_list"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_college_id_lead_id_fkey"
      columns: ["college_id","lead_id"]
isOneToOne: false
      referencedRelation: "leads"
      referencedColumns: ["college_id","id"]
    },{
      foreignKeyName: "messages_college_id_schedule_step_id_fkey"
      columns: ["college_id","schedule_step_id"]
isOneToOne: false
      referencedRelation: "message_schedule_steps"
      referencedColumns: ["college_id","id"]
    },{
      foreignKeyName: "messages_college_id_sent_by_fkey"
      columns: ["college_id","sent_by"]
isOneToOne: false
      referencedRelation: "professors"
      referencedColumns: ["college_id","id"]
    },{
      foreignKeyName: "messages_college_id_template_id_fkey"
      columns: ["college_id","template_id"]
isOneToOne: false
      referencedRelation: "message_templates"
      referencedColumns: ["college_id","id"]
    }
                  ]
                },"platform_admins": {
                  Row: {
                    "created_at": string,"name": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"name": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"name"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"professor_pins": {
                  Row: {
                    "college_id": string,"failed_attempts": number,"is_temporary": boolean,"locked_at": string | null,"pin_hash": string,"professor_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "college_id": string,"failed_attempts"?: number,"is_temporary"?: boolean,"locked_at"?: string | null,"pin_hash": string,"professor_id": string,"updated_at"?: string
                  }
                  Update: {
                    "college_id"?: string,"failed_attempts"?: number,"is_temporary"?: boolean,"locked_at"?: string | null,"pin_hash"?: string,"professor_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "professor_pins_college_id_fkey"
      columns: ["college_id"]
isOneToOne: false
      referencedRelation: "colleges"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "professor_pins_college_id_fkey"
      columns: ["college_id"]
isOneToOne: false
      referencedRelation: "platform_college_list"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "professor_pins_college_id_professor_id_fkey"
      columns: ["college_id","professor_id"]
isOneToOne: false
      referencedRelation: "professors"
      referencedColumns: ["college_id","id"]
    }
                  ]
                },"professors": {
                  Row: {
                    "college_id": string,"created_at": string,"email": string | null,"emp_id": string | null,"id": string,"is_active": boolean,"is_primary_contact": boolean,"name": string,"phone": string | null,"photo_path": string | null,"role": string
                  }
                  ComputedFields: never
                  Insert: {
                    "college_id": string,"created_at"?: string,"email"?: string | null,"emp_id"?: string | null,"id"?: string,"is_active"?: boolean,"is_primary_contact"?: boolean,"name": string,"phone"?: string | null,"photo_path"?: string | null,"role": string
                  }
                  Update: {
                    "college_id"?: string,"created_at"?: string,"email"?: string | null,"emp_id"?: string | null,"id"?: string,"is_active"?: boolean,"is_primary_contact"?: boolean,"name"?: string,"phone"?: string | null,"photo_path"?: string | null,"role"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "professors_college_id_fkey"
      columns: ["college_id"]
isOneToOne: false
      referencedRelation: "colleges"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "professors_college_id_fkey"
      columns: ["college_id"]
isOneToOne: false
      referencedRelation: "platform_college_list"
      referencedColumns: ["id"]
    }
                  ]
                },"profile_sessions": {
                  Row: {
                    "college_id": string,"professor_id": string,"session_id": string,"started_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "college_id": string,"professor_id": string,"session_id": string,"started_at"?: string
                  }
                  Update: {
                    "college_id"?: string,"professor_id"?: string,"session_id"?: string,"started_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profile_sessions_college_id_fkey"
      columns: ["college_id"]
isOneToOne: false
      referencedRelation: "colleges"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "profile_sessions_college_id_fkey"
      columns: ["college_id"]
isOneToOne: false
      referencedRelation: "platform_college_list"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "profile_sessions_college_id_professor_id_fkey"
      columns: ["college_id","professor_id"]
isOneToOne: false
      referencedRelation: "professors"
      referencedColumns: ["college_id","id"]
    }
                  ]
                },"students": {
                  Row: {
                    "address": string | null,"city": string | null,"college_id": string,"created_at": string,"full_name": string,"id": string,"parent_name": string,"parent_phone": string,"school_name": string | null,"student_phone": string | null,"tenth_board": string | null,"whatsapp_consent_at": string | null,"whatsapp_consent_by": string | null,"whatsapp_opted_out_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"city"?: string | null,"college_id": string,"created_at"?: string,"full_name": string,"id"?: string,"parent_name": string,"parent_phone": string,"school_name"?: string | null,"student_phone"?: string | null,"tenth_board"?: string | null,"whatsapp_consent_at"?: string | null,"whatsapp_consent_by"?: string | null,"whatsapp_opted_out_at"?: string | null
                  }
                  Update: {
                    "address"?: string | null,"city"?: string | null,"college_id"?: string,"created_at"?: string,"full_name"?: string,"id"?: string,"parent_name"?: string,"parent_phone"?: string,"school_name"?: string | null,"student_phone"?: string | null,"tenth_board"?: string | null,"whatsapp_consent_at"?: string | null,"whatsapp_consent_by"?: string | null,"whatsapp_opted_out_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "students_college_id_fkey"
      columns: ["college_id"]
isOneToOne: false
      referencedRelation: "colleges"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "students_college_id_fkey"
      columns: ["college_id"]
isOneToOne: false
      referencedRelation: "platform_college_list"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "students_college_id_whatsapp_consent_by_fkey"
      columns: ["college_id","whatsapp_consent_by"]
isOneToOne: false
      referencedRelation: "professors"
      referencedColumns: ["college_id","id"]
    }
                  ]
                },"voice_notes": {
                  Row: {
                    "college_id": string,"created_at": string,"id": number,"lead_id": string,"professor_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "college_id": string,"created_at"?: string,"id"?: never,"lead_id": string,"professor_id": string
                  }
                  Update: {
                    "college_id"?: string,"created_at"?: string,"id"?: never,"lead_id"?: string,"professor_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "voice_notes_college_id_fkey"
      columns: ["college_id"]
isOneToOne: false
      referencedRelation: "colleges"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "voice_notes_college_id_fkey"
      columns: ["college_id"]
isOneToOne: false
      referencedRelation: "platform_college_list"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "voice_notes_college_id_lead_id_fkey"
      columns: ["college_id","lead_id"]
isOneToOne: false
      referencedRelation: "leads"
      referencedColumns: ["college_id","id"]
    },{
      foreignKeyName: "voice_notes_college_id_professor_id_fkey"
      columns: ["college_id","professor_id"]
isOneToOne: false
      referencedRelation: "professors"
      referencedColumns: ["college_id","id"]
    }
                  ]
                }
          }
          Views: {
            "follow_up_list": {
                  Row: {
                    "action_status": string | null,"admission_year": number,"assigned_to": string,"assigned_to_name": string,"completed_at": string | null,"due_on": string,"due_text": string | null,"follow_up_number": string,"id": string,"is_high_priority": boolean,"lead_id": string,"lead_number": string,"notes": string | null,"parent": string,"parent_phone": string,"queue": number | null,"student": string,"type": string,"updated_at": string,"updated_text": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"lead_list": {
                  Row: {
                    "address": string | null,"admission_year": number,"assigned_to": string,"assigned_to_name": string,"batch": string | null,"category": string,"city": string | null,"course": string,"created_at": string,"created_text": string | null,"deleted_at": string | null,"enrolled_by_name": string,"first_note": string | null,"id": string,"is_high_priority": boolean,"lead_number": string,"lost_reason": string | null,"next_follow_up": string | null,"next_follow_up_text": string,"parent": string,"parent_phone": string,"school_name": string | null,"source": string,"status": string,"status_id": string,"student": string,"student_phone": string | null,"tenth_board": string | null,"whatsapp_consent_at": string | null,"whatsapp_opted_out_at": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"platform_college_list": {
                  Row: {
                    "admission_year": number,"code_prefix": string | null,"created_at": string,"id": string,"last_activity": string | null,"logo_path": string | null,"name": string,"onboarding_step": number,"staff": number | null,"status": string,"theme_preset": string,"total_leads": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "activate_college":
{ Args: { "p_auth_user": string,"p_college": string,"p_login_id": string }; Returns: Json
                           },
"add_welcome_message":
{ Args: { "p_lead": string }; Returns: undefined
                           },
"build_daily_report":
{ Args: { "p_college": string,"p_date"?: string }; Returns: Json
                           },
"bulk_number":
{ Args: { "p_kind": string }; Returns: number
                           },
"call_website_job":
{ Args: { "p_job": string }; Returns: undefined
                           },
"check_pin":
{ Args: { "p_pin": string,"p_professor": string }; Returns: Json
                           },
"claim_voice_note":
{ Args: { "p_lead": string }; Returns: undefined
                           },
"close_profile":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"create_due_messages":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"create_lead":
{ Args: { "p": Json }; Returns: Json
                           },
"current_college_id":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"current_professor_id":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"dashboard_stats":
{ Args: { "p_from": string,"p_to": string }; Returns: Json
                           },
"follow_up_counts":
{ Args: { "p_professor"?: string }; Returns: Json
                           },
"import_leads":
{ Args: { "p_errors": Json,"p_file_name": string,"p_rows": Json }; Returns: Json
                           },
"is_college_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"issue_temporary_pin":
{ Args: { "p_professor": string }; Returns: string
                           },
"ist_date":
{ Args: { "t": string }; Returns: string
                           },
"leader_board":
{ Args: Record<PropertyKey, never>; Returns: {
              "active": number,"converted": number,"name": string,"total": number
            }[]
                           },
"list_profiles":
{ Args: Record<PropertyKey, never>; Returns: {
              "id": string,"is_locked": boolean,"name": string,"photo_path": string,"role": string
            }[]
                           },
"log_follow_up":
{ Args: { "p_channel": string,"p_follow_up"?: string,"p_lead": string,"p_notes": string }; Returns: Json
                           },
"mark_missed_follow_ups":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"move_open_leads":
{ Args: { "p_from": string,"p_to": string }; Returns: number
                           },
"next_follow_up":
{ Args: { "p_due"?: string,"p_lead": string }; Returns: undefined
                           },
"open_profile":
{ Args: { "p_pin": string,"p_professor": string }; Returns: Json
                           },
"pin_is_weak":
{ Args: { "p_pin": string }; Returns: boolean
                           },
"pin_length":
{ Args: { "p_role": string }; Returns: number
                           },
"platform_end_sessions":
{ Args: { "p_college": string }; Returns: undefined
                           },
"platform_make_primary_contact":
{ Args: { "p_professor": string }; Returns: undefined
                           },
"platform_reset_admin_pin":
{ Args: { "p_professor": string }; Returns: string
                           },
"report_stats":
{ Args: { "p_from"?: string,"p_to"?: string }; Returns: Json
                           },
"require_admin":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"require_primary_contact":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"reset_pin":
{ Args: { "p_professor": string }; Returns: string
                           },
"save_call_note":
{ Args: { "p": Json,"p_channel": string,"p_follow_up"?: string,"p_lead": string,"p_notes": string }; Returns: Json
                           },
"save_onboarding_step":
{ Args: { "d": Json,"p_college": string,"p_next": number,"p_step": number }; Returns: string
                           },
"save_staff":
{ Args: { "p_data": Json,"p_id": string }; Returns: Json
                           },
"session_context":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"session_is_live":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"set_next_follow_up":
{ Args: { "p_due": string,"p_lead": string }; Returns: undefined
                           },
"set_own_pin":
{ Args: { "p_new_pin": string,"p_old_pin": string,"p_professor": string }; Returns: Json
                           },
"set_primary_contact":
{ Args: { "p_id": string,"p_on": boolean }; Returns: undefined
                           },
"set_staff_active":
{ Args: { "p_active": boolean,"p_id": string,"p_move_to"?: string }; Returns: Json
                           },
"start_profile":
{ Args: { "p_professor": string }; Returns: undefined
                           },
"today_ist":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"update_lead":
{ Args: { "p": Json,"p_lead": string }; Returns: undefined
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            
          }
        }
} as const
