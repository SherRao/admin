"use server";

import { signOut } from "@/auth";

/** Signing out lands on the home page, which sends the browser on to sign-in. */
export const signOutOwner = async () => {
    await signOut({ redirectTo: "/" });
};
