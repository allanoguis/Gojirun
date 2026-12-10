"use client";
import React from "react";
import { useUser } from "@auth0/nextjs-auth0/client";
import Image from "next/image";
import useSWR from "swr";

const guestAvatarUrl =
  (typeof process !== "undefined" && process.env?.NEXT_PUBLIC_GUEST_AVATAR_URL?.trim()) ||
  "https://api.dicebear.com/7.x/avataaars/png?seed=Guest&size=200";

async function fetchProfile(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error("Failed to fetch profile data");
  return response.json();
}

export default function ProfilePage() {
  const { user, isLoading } = useUser();
  const isSignedIn = Boolean(user);
  const targetUserId = isSignedIn ? user?.sub : "000000";
  const { data, error, isValidating, mutate } = useSWR(
    !isLoading && targetUserId ? `/api/profile?userId=${encodeURIComponent(targetUserId)}` : null,
    fetchProfile,
    { revalidateOnMount: true, shouldRetryOnError: false }
  );
  const profileError = error || (!isLoading && !targetUserId);
  const profileLoading = isLoading || (!data && !profileError);
  const userProfile = data?.user;
  const pastGames = data?.pastGames || [];

  const uname = user ? user.given_name || user.nickname || user.name || "User" : "Guest";
  const uemail =
    isSignedIn && user?.email
      ? user.email
      : "";
  const ucd =
    isSignedIn && userProfile?.created_at
      ? new Date(userProfile.created_at).toLocaleDateString()
      : "—";
  const uls =
    isSignedIn && userProfile?.last_sign_in_at
      ? new Date(userProfile.last_sign_in_at).toLocaleDateString()
      : "—";

  // Calculate avatar URL after userProfile state is available
  const uimage =
    isSignedIn && user
      ? (userProfile?.profile_image_url || user.picture || guestAvatarUrl)
      : guestAvatarUrl;

  return (
    <div className="flex flex-col items-center min-h-screen w-full pt-[calc(var(--nav-height)+2rem)] pb-20 px-4">
      <div className="w-full max-w-4xl">
        <header className="flex flex-col md:flex-row items-center gap-6 pb-12 border-b border-primary/10">
          <div className="relative group">
            <div className="absolute -inset-1 bg-gradient-to-r from-primary to-orange-400 rounded-full blur opacity-25 group-hover:opacity-50 transition duration-1000"></div>
            <Image
              src={uimage}
              alt={uname}
              width={100}
              height={100}
              className="relative w-24 h-24 md:w-32 md:h-32 rounded-full border-4 border-background object-cover shadow-xl"
              onError={(e) => {
                console.log("Profile avatar load error for:", uname, "URL:", e.target.src);
                // Fallback to guest avatar if the database/Auth0 avatar fails
                e.target.src = guestAvatarUrl;
              }}
              onLoad={() => {
                console.log("Profile avatar loaded successfully for:", uname, "URL:", uimage);
              }}
              unoptimized
            />
          </div>
          <div className="text-center md:text-left">
            <h1 className="font-black text-3xl md:text-5xl text-primary uppercase tracking-tighter antialiased">
              {uname}
            </h1>
            {uemail && (
              <p className="font-mono text-sm md:text-lg text-primary/60 mt-2 lowercase">
                {uemail}
              </p>
            )}
            {!isSignedIn && (
              <p className="font-mono text-xs text-primary/40 uppercase tracking-widest mt-2 antialiased">
                Guest Player Account
              </p>
            )}
          </div>
        </header>

        {profileError && (
          <div role="alert" className="mt-8 flex flex-col items-start gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-5 text-primary">
            <p className="font-bold">Couldn&apos;t load your profile data.</p>
            <p className="text-sm text-primary/70">Your scores and game history are temporarily unavailable. Please try again.</p>
            {targetUserId && (
              <button
                type="button"
                onClick={() => mutate()}
                disabled={isValidating}
                className="rounded-lg bg-primary px-4 py-2 text-sm font-bold text-secondary transition-opacity hover:opacity-80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50"
              >
                {isValidating ? "Trying again..." : "Try again"}
              </button>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6 my-12 antialiased">
          <div className="p-6 rounded-2xl bg-primary shadow-xl text-secondary flex flex-col items-center justify-center transform hover:scale-[1.02] transition-transform">
            <p className="font-bold text-xs uppercase tracking-widest opacity-70">Created At</p>
            <p className="font-black text-xl md:text-2xl mt-1 font-mono">{isSignedIn ? ucd : "---"}</p>
          </div>
          <div className="p-6 rounded-2xl bg-primary shadow-xl text-secondary flex flex-col items-center justify-center transform hover:scale-[1.02] transition-transform">
            <p className="font-bold text-xs uppercase tracking-widest opacity-70">Last Sign In</p>
            <p className="font-black text-xl md:text-2xl mt-1 font-mono">{isSignedIn ? uls : "---"}</p>
          </div>
          <div className="p-6 rounded-2xl bg-primary shadow-xl text-secondary flex flex-col items-center justify-center transform hover:scale-[1.02] transition-transform">
            <p className="font-bold text-xs uppercase tracking-widest opacity-70">High Score</p>
            <p className="font-black text-3xl md:text-4xl mt-1 font-mono tracking-tighter">
              {data ? (data.highScore || 0).toLocaleString() : "—"}
            </p>
          </div>
        </div>

        <div className="mt-16">
          <div className="flex items-center gap-4 mb-8">
            <h2 className="text-xl md:text-3xl font-black text-primary uppercase tracking-widest antialiased">
              Past 10 Games
            </h2>
            <div className="h-1 flex-grow bg-primary/10 rounded-full"></div>
          </div>

          {profileLoading ? (
            <p role="status" className="text-primary/70">Loading profile data...</p>
          ) : !data ? null : pastGames.length > 0 ? (
            <div className="overflow-hidden rounded-2xl border border-primary/10 shadow-2xl bg-background/50 backdrop-blur-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-primary/5 text-primary/60 text-[10px] md:text-xs uppercase tracking-[0.2em] font-bold">
                      <th className="px-6 py-4 md:py-6 whitespace-nowrap">Date</th>
                      <th className="px-6 py-4 md:py-6 whitespace-nowrap">Score</th>
                      <th className="px-6 py-4 md:py-6 whitespace-nowrap text-right">Device/Browser</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-primary/5">
                    {pastGames.map((game, index) => (
                      <tr
                        key={game.id}
                        className="hover:bg-primary/[0.02] transition-colors duration-300 antialiased"
                      >
                        <td className="px-6 py-4 md:py-6 text-xs md:text-sm font-medium text-primary/80">
                          {new Date(game.created_at).toLocaleDateString()}
                          <span className="block text-[10px] opacity-40 font-mono mt-0.5">
                            {new Date(game.created_at).toLocaleTimeString()}
                          </span>
                        </td>
                        <td className="px-6 py-4 md:py-6">
                          <span className="font-black text-lg md:text-xl text-primary font-mono tracking-tighter">
                            {game.score.toLocaleString()}
                          </span>
                        </td>
                        <td className="px-6 py-4 md:py-6 text-right">
                          <span className="inline-block px-3 py-1 rounded-full bg-primary/5 text-[9px] md:text-[10px] font-bold text-primary/60 border border-primary/10 shadow-sm uppercase whitespace-nowrap">
                            {game.device_type || "Unknown"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-24 px-6 rounded-3xl border-2 border-dashed border-primary/10 bg-primary/[0.01]">
              <div className="w-16 h-16 rounded-full bg-primary/5 flex items-center justify-center mb-6">
                <span className="text-3xl opacity-20 transform -rotate-12">🎮</span>
              </div>
              <p className="text-center text-lg md:text-xl font-medium text-primary/40 uppercase tracking-widest antialiased">
                No past games found.
              </p>
              <p className="text-center text-[10px] md:text-xs text-primary/30 mt-2 uppercase tracking-tight antialiased">
                Get started and set your first high score!
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
