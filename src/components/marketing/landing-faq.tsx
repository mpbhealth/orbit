"use client";

import { useId, useState } from "react";
import { FAQ } from "@/components/marketing/landing-content";
import styles from "@/components/marketing/landing.module.css";

export function LandingFaq() {
  const [open, setOpen] = useState<number | null>(null);
  const baseId = useId();

  return (
    <div className={styles.faqList}>
      {FAQ.map((item, index) => {
        const isOpen = open === index;
        const panelId = `${baseId}-panel-${index}`;
        const buttonId = `${baseId}-button-${index}`;
        return (
          <article key={item.q}>
            <button
              id={buttonId}
              type="button"
              className={styles.faqButton}
              aria-expanded={isOpen}
              aria-controls={panelId}
              onClick={() => setOpen(isOpen ? null : index)}
            >
              {item.q}
              <span className={styles.plus} aria-hidden="true">
                {isOpen ? "–" : "+"}
              </span>
            </button>
            <div
              id={panelId}
              role="region"
              aria-labelledby={buttonId}
              className={`${styles.faqPanel} ${isOpen ? styles.faqOpen : ""}`}
              inert={!isOpen}
            >
              <div className={styles.faqAnswerWrap}>
                <p className={styles.faqAnswer}>{item.a}</p>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
