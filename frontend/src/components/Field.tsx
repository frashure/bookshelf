import type { ReactNode } from "react";

interface FieldProps {
  label: string;
  /** For composite controls. A <label> around several buttons sends stray clicks to the first one. */
  group?: boolean;
  children: ReactNode;
}

export default function Field({ label, group, children }: FieldProps) {
  const Wrapper = group ? "div" : "label";
  return (
    <Wrapper className="block space-y-1.5">
      <span className="eyebrow block">{label}</span>
      {children}
    </Wrapper>
  );
}
