"use client";

interface SkipLinkProps {
  label: string;
  targetId?: string;
}

export function SkipLink({
  label,
  targetId = "main-content",
}: SkipLinkProps) {
  return (
    <a href={`#${targetId}`} className="skip-link">
      {label}
    </a>
  );
}
