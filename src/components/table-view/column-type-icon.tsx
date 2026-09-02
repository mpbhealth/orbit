import {
  AlignLeft,
  Calendar,
  CalendarRange,
  CheckSquare,
  Hash,
  Link,
  ListFilter,
  ListTodo,
  Mail,
  Paperclip,
  Phone,
  Star,
  Tag,
  Type,
  User,
  type LucideIcon,
} from "lucide-react";
import type { ColumnIconName } from "@/lib/columns";

const ICONS: Record<ColumnIconName, LucideIcon> = {
  text: Type,
  number: Hash,
  status: ListFilter,
  date: Calendar,
  person: User,
  checkbox: CheckSquare,
  tags: Tag,
  link: Link,
  long_text: AlignLeft,
  dropdown: ListTodo,
  email: Mail,
  phone: Phone,
  file: Paperclip,
  rating: Star,
  timeline: CalendarRange,
};

export function getColumnTypeIcon(name: ColumnIconName | string): LucideIcon {
  return ICONS[name as ColumnIconName] ?? Type;
}
