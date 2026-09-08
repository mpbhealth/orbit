import {
  AlignLeft,
  Calendar,
  CalendarDays,
  CalendarRange,
  CheckSquare,
  Clock,
  FunctionSquare,
  Hash,
  Link,
  ListFilter,
  ListTodo,
  Mail,
  MapPin,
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
  hour: Clock,
  week: CalendarDays,
  location: MapPin,
  formula: FunctionSquare,
};

export function getColumnTypeIcon(name: ColumnIconName | string): LucideIcon {
  return ICONS[name as ColumnIconName] ?? Type;
}
