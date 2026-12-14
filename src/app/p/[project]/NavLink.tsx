"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type NavLinkProps = {
    href: string;
    className?: string;
    /** Only the page itself counts as current, not the pages under it. */
    exact?: boolean;
    children: React.ReactNode;
};

/** A link in a project's navigation, marked while you're on its page or (unless `exact`) one under it. */
export const NavLink = ({ href, className, exact = false, children }: NavLinkProps) => {
    const pathname = usePathname();
    const under = !exact && pathname.startsWith(`${href}/`);
    return (
        <Link href={href} className={className} aria-current={pathname === href ? "page" : under || undefined}>
            {children}
        </Link>
    );
};
