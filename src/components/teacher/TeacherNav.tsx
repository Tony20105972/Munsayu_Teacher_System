"use client";

import { Fragment } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { teacherNav, type TeacherNavItem } from "./nav";
import styles from "./teacher-shell.module.css";

function withGroupStarts(items: TeacherNavItem[]) {
  return items.reduce<{ item: TeacherNavItem; isNewGroup: boolean }[]>(
    (acc, item) => {
      const prevGroup = acc.at(-1)?.item.group;
      const isNewGroup = Boolean(item.group) && item.group !== prevGroup;
      acc.push({ item, isNewGroup });
      return acc;
    },
    [],
  );
}

export function TeacherNav() {
  const pathname = usePathname();
  const items = withGroupStarts(teacherNav);

  return (
    <nav className={styles.nav}>
      {items.map(({ item, isNewGroup }) => {
        const isCurrent = pathname === item.href;

        return (
          <Fragment key={item.href}>
            {isNewGroup && <div className={styles.navGroup}>{item.group}</div>}
            <Link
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
          </Fragment>
        );
      })}
    </nav>
  );
}
