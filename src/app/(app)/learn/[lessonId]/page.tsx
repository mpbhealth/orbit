import { notFound } from "next/navigation";
import { LessonPlayer } from "@/components/learn/LessonPlayer";
import { getLesson } from "@/lib/learn/catalog";

interface LessonPageProps {
  params: Promise<{ lessonId: string }>;
}

export async function generateMetadata({ params }: LessonPageProps) {
  const { lessonId } = await params;
  const lesson = getLesson(lessonId);
  return {
    title: lesson ? `${lesson.title} | Learn` : "Lesson | Learn",
  };
}

export default async function LessonPage({ params }: LessonPageProps) {
  const { lessonId } = await params;
  const lesson = getLesson(lessonId);

  if (!lesson) {
    notFound();
  }

  return (
    <div className="orbit-page max-w-3xl">
      <LessonPlayer lesson={lesson} />
    </div>
  );
}
