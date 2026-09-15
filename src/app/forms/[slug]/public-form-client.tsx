"use client";

import { useState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LearnSpot } from "@/components/learn/LearnSpot";

interface FormField {
  id: string;
  key: string;
  label: string;
  type: "text" | "number" | "date" | "checkbox" | "textarea" | "select" | "email" | "phone";
  column_key?: string;
  required: boolean;
  placeholder?: string;
  options?: { label: string; value: string }[];
}

interface PublicFormClientProps {
  form: {
    id: string;
    name: string;
    description: string | null;
    fields: FormField[];
    requires_captcha: boolean;
    thank_you_message?: string | null;
  };
  captcha?: { prompt: string; token: string } | null;
}

export function PublicFormClient({ form, captcha }: PublicFormClientProps) {
  const [formData, setFormData] = useState<Record<string, unknown>>({});
  const [captchaAnswer, setCaptchaAnswer] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Validate required fields
    for (const field of form.fields) {
      if (field.required && !formData[field.key]) {
        setError(`${field.label} is required`);
        return;
      }
    }

    setIsSubmitting(true);

    try {
      const response = await fetch("/api/forms/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          formId: form.id,
          data: formData,
          captchaToken: captcha?.token,
          captchaAnswer,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Submission failed");
      }

      setIsSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission failed");
    }

    setIsSubmitting(false);
  };

  const handleFieldChange = (key: string, value: unknown) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
  };

  if (isSubmitted) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="pt-8 pb-8 text-center">
            <div className="mb-4 flex justify-center">
              <div className="h-16 w-16 rounded-full bg-green-500/10 flex items-center justify-center">
                <CheckCircle2 className="h-8 w-8 text-green-500" />
              </div>
            </div>
            <h2 className="text-xl font-semibold mb-2">Thank You!</h2>
            <p className="text-muted-foreground">
              {form.thank_you_message || "Your submission has been received successfully."}
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <LearnSpot id="forms.public" className="block min-h-screen">
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 flex items-center justify-center p-4" data-tour="public-form">
      <Card className="w-full max-w-lg">
        <CardHeader>
          <CardTitle>{form.name}</CardTitle>
          {form.description && (
            <CardDescription>{form.description}</CardDescription>
          )}
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {form.fields.map((field) => (
              <div key={field.id} className="space-y-2">
                <Label htmlFor={field.key}>
                  {field.label}
                  {field.required && (
                    <span className="text-destructive ml-1">*</span>
                  )}
                </Label>

                {field.type === "text" && (
                  <Input
                    id={field.key}
                    placeholder={field.placeholder}
                    value={(formData[field.key] as string) || ""}
                    onChange={(e) => handleFieldChange(field.key, e.target.value)}
                    required={field.required}
                  />
                )}

                {field.type === "textarea" && (
                  <Textarea
                    id={field.key}
                    placeholder={field.placeholder}
                    value={(formData[field.key] as string) || ""}
                    onChange={(e) => handleFieldChange(field.key, e.target.value)}
                    required={field.required}
                    rows={4}
                  />
                )}

                {field.type === "number" && (
                  <Input
                    id={field.key}
                    type="number"
                    placeholder={field.placeholder}
                    value={(formData[field.key] as number) || ""}
                    onChange={(e) =>
                      handleFieldChange(field.key, parseFloat(e.target.value))
                    }
                    required={field.required}
                  />
                )}

                {field.type === "date" && (
                  <Input
                    id={field.key}
                    type="date"
                    value={(formData[field.key] as string) || ""}
                    onChange={(e) => handleFieldChange(field.key, e.target.value)}
                    required={field.required}
                  />
                )}

                {(field.type === "email" || field.type === "phone") && (
                  <Input
                    id={field.key}
                    type={field.type === "email" ? "email" : "tel"}
                    placeholder={field.placeholder}
                    value={(formData[field.key] as string) || ""}
                    onChange={(e) => handleFieldChange(field.key, e.target.value)}
                    required={field.required}
                  />
                )}

                {field.type === "select" && (
                  <select
                    id={field.key}
                    className="flex h-10 w-full rounded-md border bg-background px-3 text-sm"
                    value={(formData[field.key] as string) || ""}
                    onChange={(e) => handleFieldChange(field.key, e.target.value)}
                    required={field.required}
                  >
                    <option value="">Select...</option>
                    {(field.options || []).map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                )}

                {field.type === "checkbox" && (
                  <div className="flex items-center gap-2">
                    <Checkbox
                      id={field.key}
                      checked={(formData[field.key] as boolean) || false}
                      onCheckedChange={(checked) =>
                        handleFieldChange(field.key, checked)
                      }
                    />
                    <Label htmlFor={field.key} className="font-normal">
                      {field.placeholder || "Yes"}
                    </Label>
                  </div>
                )}
              </div>
            ))}

            {form.requires_captcha && captcha && (
              <div className="space-y-2">
                <Label htmlFor="captcha">{captcha.prompt}</Label>
                <Input
                  id="captcha"
                  value={captchaAnswer}
                  onChange={(e) => setCaptchaAnswer(e.target.value)}
                  required
                />
              </div>
            )}

            {error && (
              <div className="text-sm text-destructive p-3 rounded bg-destructive/10">
                {error}
              </div>
            )}

            <Button
              type="submit"
              className="w-full"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : null}
              Submit
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Footer */}
      <div className="fixed bottom-4 left-0 right-0 text-center">
        <p className="text-xs text-muted-foreground">
          Powered by <span className="font-semibold">Orbit</span>
        </p>
      </div>
    </div>
    </LearnSpot>
  );
}




