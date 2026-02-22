import Link from "next/link";
import type { Route } from "next";

type Breadcrumb = {
  label: string;
  href?: Route;
};

export function PageHeader({
  title,
  description,
  breadcrumbs,
  action,
}: {
  title: string;
  description?: string;
  breadcrumbs?: Breadcrumb[];
  action?: React.ReactNode;
}) {
  return (
    <div className="px-6 pt-6">
      {breadcrumbs && breadcrumbs.length > 0 && (
        <div className="mb-3 flex items-center gap-1.5 text-[13px] text-zinc-500">
          {breadcrumbs.map((crumb, i) => (
            <span key={i}>
              {i > 0 && <span className="px-1 opacity-50">/</span>}
              {crumb.href ? (
                <Link href={crumb.href} className="transition hover:text-zinc-50">
                  {crumb.label}
                </Link>
              ) : (
                <span>{crumb.label}</span>
              )}
            </span>
          ))}
        </div>
      )}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="mb-1 text-[22px]">{title}</h1>
          {description && (
            <p className="m-0 text-zinc-500">
              {description}
            </p>
          )}
        </div>
        {action && <div>{action}</div>}
      </div>
    </div>
  );
}
