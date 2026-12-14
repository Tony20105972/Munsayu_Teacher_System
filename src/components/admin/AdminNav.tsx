"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { adminNav, type AdminRole } from "./nav";
import styles from "./admin-shell.module.css";

export function AdminNav({ role }: { role: AdminRole }) {
  const pathname = usePathname();
  const items = adminNav.filter((item) => item.roles.includes(role));

  return (
    <nav className={styles.nav}>
      {items.map((item) => {
        const isCurrent = pathname === item.href;

        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isCurrent ? "page" : undefined}
            className={
              isCurrent
                ? `${styles.navLink} ${styles.navLinkOn}`
                : styles.navLink
            }
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
