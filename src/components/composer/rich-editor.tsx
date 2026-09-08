"use client";

import { useEffect, useRef } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import {
  Bold,
  Italic,
  Link2,
  List,
  ListOrdered,
  Paperclip,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { Button } from "@/components/ui/button";
import { sanitizeComposerHtml } from "@/lib/composer/sanitize";

export type ComposerFile = {
  id: string;
  file: File;
};

type RichEditorProps = {
  valueHtml?: string;
  placeholder?: string;
  disabled?: boolean;
  onChange: (html: string, text: string) => void;
  onSubmit?: () => void;
  files?: ComposerFile[];
  onFilesChange?: (files: ComposerFile[]) => void;
  className?: string;
  minHeightClass?: string;
};

export function RichEditor({
  valueHtml,
  placeholder = "Write a message…",
  disabled,
  onChange,
  onSubmit,
  files = [],
  onFilesChange,
  className,
  minHeightClass = "min-h-[88px]",
}: RichEditorProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const lastHtml = useRef(valueHtml ?? "");

  const editor = useEditor({
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    editable: !disabled,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
      }),
      Link.configure({
        openOnClick: false,
        autolink: true,
      }),
      Placeholder.configure({ placeholder }),
    ],
    content: valueHtml || "",
    onUpdate: ({ editor: instance }) => {
      const html = instance.getHTML();
      lastHtml.current = html;
      onChange(html, instance.getText());
    },
    editorProps: {
      attributes: {
        class: cn(
          "outline-none px-3 py-2 text-sm leading-relaxed",
          minHeightClass
        ),
      },
      handleKeyDown: (_view, event) => {
        if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
          event.preventDefault();
          onSubmit?.();
          return true;
        }
        return false;
      },
    },
  });

  useEffect(() => {
    if (!editor) return;
    editor.setEditable(!disabled);
  }, [disabled, editor]);

  useEffect(() => {
    if (!editor || valueHtml === undefined) return;
    if (valueHtml === lastHtml.current) return;
    editor.commands.setContent(valueHtml || "", { emitUpdate: false });
    lastHtml.current = valueHtml;
  }, [editor, valueHtml]);

  const addLink = () => {
    if (!editor) return;
    const href = window.prompt("Link URL");
    if (!href) return;
    editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
  };

  const addFiles = (list: FileList | null) => {
    if (!list || !onFilesChange) return;
    const next = [...files];
    for (const file of Array.from(list)) {
      next.push({ id: crypto.randomUUID(), file });
    }
    onFilesChange(next);
  };

  return (
    <div className={cn("rounded-lg border bg-background", className)}>
      <div className="flex items-center gap-0.5 border-b px-1 py-0.5">
        <ToolbarButton
          active={editor?.isActive("bold")}
          onClick={() => editor?.chain().focus().toggleBold().run()}
          label="Bold"
        >
          <Bold className="h-3.5 w-3.5" />
        </ToolbarButton>
        <ToolbarButton
          active={editor?.isActive("italic")}
          onClick={() => editor?.chain().focus().toggleItalic().run()}
          label="Italic"
        >
          <Italic className="h-3.5 w-3.5" />
        </ToolbarButton>
        <ToolbarButton
          active={editor?.isActive("bulletList")}
          onClick={() => editor?.chain().focus().toggleBulletList().run()}
          label="Bulleted list"
        >
          <List className="h-3.5 w-3.5" />
        </ToolbarButton>
        <ToolbarButton
          active={editor?.isActive("orderedList")}
          onClick={() => editor?.chain().focus().toggleOrderedList().run()}
          label="Numbered list"
        >
          <ListOrdered className="h-3.5 w-3.5" />
        </ToolbarButton>
        <ToolbarButton active={editor?.isActive("link")} onClick={addLink} label="Link">
          <Link2 className="h-3.5 w-3.5" />
        </ToolbarButton>
        {onFilesChange ? (
          <>
            <ToolbarButton onClick={() => fileRef.current?.click()} label="Attach file">
              <Paperclip className="h-3.5 w-3.5" />
            </ToolbarButton>
            <input
              ref={fileRef}
              type="file"
              multiple
              className="hidden"
              onChange={(event) => {
                addFiles(event.target.files);
                event.target.value = "";
              }}
            />
          </>
        ) : null}
      </div>
      <EditorContent editor={editor} className="rich-editor" />
      {files.length > 0 ? (
        <ul className="flex flex-wrap gap-1.5 border-t px-2 py-1.5 text-xs text-muted-foreground">
          {files.map((item) => (
            <li
              key={item.id}
              className="flex items-center gap-1 rounded-md bg-muted px-2 py-0.5"
            >
              <span className="max-w-[160px] truncate">{item.file.name}</span>
              <button
                type="button"
                className="text-muted-foreground hover:text-foreground"
                onClick={() => onFilesChange?.(files.filter((f) => f.id !== item.id))}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function ToolbarButton({
  children,
  onClick,
  active,
  label,
}: {
  children: React.ReactNode;
  onClick: () => void;
  active?: boolean;
  label: string;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className={cn("h-7 w-7", active && "bg-muted text-foreground")}
      aria-label={label}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}

export function RichHtml({ html, fallback }: { html?: string | null; fallback: string }) {
  if (html) {
    return (
      <div
        className="rich-html text-sm break-words [&_a]:underline [&_ul]:list-disc [&_ol]:list-decimal [&_ul]:pl-5 [&_ol]:pl-5"
        dangerouslySetInnerHTML={{ __html: sanitizeComposerHtml(html) }}
      />
    );
  }
  return <p className="text-sm whitespace-pre-wrap break-words">{fallback}</p>;
}
