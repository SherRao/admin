import type { Metadata } from "next";
import Link from "next/link";
import { signOutOwner } from "./actions";
import "./admin.css";

export const metadata: Metadata = {
    title: { template: "%s · admin", default: "admin" },
    // Private: no page is indexed or followed, and robots.txt disallows everything too.
    robots: { index: false, follow: false },
};

/** The panel's shell: a way home and sign-out. Pages check the owner session themselves. */
const RootLayout = ({ children }: Readonly<{ children: React.ReactNode }>) => (
    <html lang="en">
        <body>
            <div className="admin">
                <a className="skip" href="#main">
                    Skip to content
                </a>
                <header className="admin-head">
                    <Link href="/" className="brand">
                        content admin
                    </Link>
                    <form action={signOutOwner}>
                        <button type="submit">Sign out</button>
                    </form>
                </header>
                <main id="main" tabIndex={-1}>
                    {children}
                </main>
            </div>
        </body>
    </html>
);

export default RootLayout;
