"use client"; // Marks this component as client-side

import { useUser } from "@auth0/nextjs-auth0/client";
import { motion } from "framer-motion";
import StartButton from "./ui/start-button";
import Image from "next/image";
import herogojira from "@/assets/images/hero/herogojira.png";
import herotank from "@/assets/images/hero/herotank.png";
import cloud1 from "@/assets/images/game/cloud1.png";
import { useRouter } from "next/navigation";

const clouds = [
  { id: 0, top: "8%", delay: -3, duration: 40, width: 180, opacity: "0.55", blur: "blur(0px)" },
  { id: 1, top: "20%", delay: -12, duration: 45, width: 220, opacity: "0.45", blur: "blur(1px)" },
  { id: 2, top: "35%", delay: -25, duration: 35, width: 130, opacity: "0.65", blur: "blur(2px)" },
  { id: 3, top: "12%", delay: -39, duration: 48, width: 200, opacity: "0.50", blur: "blur(0px)" },
  { id: 4, top: "42%", delay: -18, duration: 38, width: 150, opacity: "0.40", blur: "blur(1px)" },
  { id: 5, top: "28%", delay: -48, duration: 42, width: 240, opacity: "0.60", blur: "blur(2px)" },
  { id: 6, top: "6%", delay: -30, duration: 32, width: 120, opacity: "0.35", blur: "blur(0px)" },
  { id: 7, top: "38%", delay: -55, duration: 46, width: 190, opacity: "0.55", blur: "blur(1px)" },
  { id: 8, top: "24%", delay: -8, duration: 36, width: 160, opacity: "0.48", blur: "blur(2px)" },
];

export default function Hero() {
  const { user, isLoading } = useUser();
  // Safely get the username, or use firstName, or fallback to "Guest"
  const username = user ? user.given_name || user.nickname || user.name || "User" : "Guest";

  // Animation variants
  const loadingVariants = {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: { duration: 0.5 } },
  };

  const router = useRouter();
  const Start = () => {
    router.push("/game");
  };

  return (
    <>
      <section className="relative flex items-start justify-center h-screen w-full bg-gradient-to-b from-blue-400 to-orange-400 dark:from-blue-900 dark:to-orange-900 overflow-hidden">
        {/* Loading Screen */}
        {isLoading && (
          <motion.div
            variants={loadingVariants}
            initial="hidden"
            animate="visible"
            className="absolute inset-0 flex items-center justify-center bg-background z-20"
          >
            <h2 className="text-2xl font-bold">Loading...</h2>
          </motion.div>
        )}

        {/* Continuous Clouds - Background Layer */}
        {clouds.map((cloud) => (
          <motion.div
            key={cloud.id}
            initial={{ opacity: Number(cloud.opacity) * 0.6, x: "110vw", top: cloud.top }}
            animate={{
              x: "-110vw",
            }}
            transition={{
              duration: cloud.duration,
              delay: cloud.delay,
              ease: "linear",
              repeat: Infinity,
            }}
            className={`absolute pointer-events-none select-none ${cloud.blur}`}
          >
            <Image src={cloud1} alt="" width={cloud.width} />
          </motion.div>
        ))}

        {/* Main Content */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: isLoading ? 0 : 1 }}
          transition={{ duration: 0.5 }}
          className="relative z-30 text-center px-4 flex flex-col justify-start items-center pt-28 md:pt-24 lg:pt-32"
        >
          <h1 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-extrabold mb-4 sm:mb-5 md:mb-6 uppercase text-balance">
            Welcome to Gojirun, {username}!
          </h1>

          <p className="text-sm sm:text-base md:text-lg mb-4 sm:mb-5 md:mb-6 opacity-90">
            A 2D platformer inspired by the classic Chrome T-Rex run.
          </p>

          <StartButton
            onClick={Start}
            className="text-lg font-bold"
          >
            Play Now
          </StartButton>
        </motion.div>

        {/* gojira */}
        <motion.div
          initial={{ opacity: 0, x: -500 }}
          animate={{
            opacity: 1,
            x: 0,
            bottom: 0,
          }}
          transition={{ duration: 1, type: "spring", damping: 20 }}
          className="absolute left-0 bottom-0 pointer-events-none z-20"
        >
          <div className="relative h-[300px] w-[300px] md:h-[400px] md:w-[400px] lg:h-[500px] lg:w-[500px]">
            <Image
              src={herogojira}
              alt="Gojira Hero"
              fill
              className="object-contain object-bottom"
              priority
            />
          </div>
        </motion.div>

        {/* tank - hidden on mobile, visible from md breakpoint */}
        <motion.div
          initial={{ opacity: 0, x: 500 }}
          animate={{
            opacity: 1,
            x: 0,
            bottom: 0,
          }}
          transition={{ duration: 1, delay: 0.2, type: "spring", damping: 20 }}
          className="absolute right-0 bottom-0 pointer-events-none z-20 hidden md:block"
        >
          <div className="relative w-[250px] md:w-[500px] h-[150px] md:h-[250px]">
            <Image
              src={herotank}
              alt="Tank Hero"
              fill
              className="object-contain object-bottom"
            />
          </div>
        </motion.div>
      </section>
    </>
  );
}
