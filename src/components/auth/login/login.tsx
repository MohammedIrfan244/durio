"use client";

import { signIn } from "next-auth/react";
import { useState, useEffect } from "react";
import { GoogleSignIn } from "@capawesome/capacitor-google-sign-in";
import { useCapacitor } from "@/hooks/use-capacitor";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";

import { Button } from "@/components/ui/button";
import PrivacyModal from "./privacy-policy";
import { APP_NAME } from "@/lib/brand";
import GoogleButton from "@/components/decoration/google-button";
import Link from "next/link";
import { ExternalLink } from "lucide-react";

export default function Login() {
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const isCapacitor = useCapacitor();
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  useEffect(() => {
    if (isCapacitor) {
      GoogleSignIn.initialize({
        clientId: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID!,
      }).catch(console.error);
    }
  }, [isCapacitor]);

  const handleNativeSignIn = async () => {
    try {
      setIsLoading(true);
      const result = await GoogleSignIn.signIn();
      
      if (result.idToken) {
        // Pass the native Android token to our Next.js backend for verification
        const res = await signIn("google-native", { 
          idToken: result.idToken, 
          redirect: false,
        });

        if (res?.ok) {
          router.replace("/dashboard");
        } else {
          toast.error("Login verification failed");
          setIsLoading(false);
        }
      } else {
        toast.error("Login failed: Missing ID Token");
        setIsLoading(false);
      }
    } catch (error) {
      console.error("Native Google Sign-In Error:", error);
      const message = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
      const isUserCancelled = message.includes("cancel") || message.includes("dismiss");

      if (isUserCancelled) {
        toast.error("Google login was cancelled.");
        setIsLoading(false);
        return;
      }

      // Fall back to standard web OAuth if native Google Play Services fails
      await signIn("google");
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-background">
      {/* Privacy Modal */}
      <PrivacyModal open={privacyOpen} onClose={() => setPrivacyOpen(false)} />

      {/* Login Card */}
      <Card className="w-[380px] shadow-lg border border-border">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl font-semibold text-foreground">
            Welcome to <span className="title">{APP_NAME}</span>
          </CardTitle>
          <CardDescription>
            Your plan matters. Login or create an account to get started!
          </CardDescription>
        </CardHeader>

        <CardContent className="pt-4">

          {/* Google Sign-In Button */}
          <div className="flex flex-col gap-3 w-full">
            {isCapacitor ? (
              <Button
                variant="default"
                onClick={handleNativeSignIn}
                disabled={isLoading}
                className="w-full flex items-center justify-center cursor-pointer gap-2 py-2.5 shadow-sm hover:shadow transition-all"
              >
                {isLoading ? "Signing in..." : <GoogleButton />}
              </Button>
            ) : (
              <Button
                variant="default"
                onClick={() => signIn("google")}
                className="w-full flex items-center justify-center cursor-pointer gap-2 py-2.5 shadow-sm hover:shadow transition-all"
              >
                <GoogleButton />
              </Button>
            )}
          </div>

          {/* Policy Text */}
          <p className="text-[11px] text-muted-foreground mt-6 text-center leading-normal">
            By continuing, you agree to our{" "}
            <button
              onClick={() => setPrivacyOpen(true)}
              className="underline underline-offset-2 text-foreground hover:opacity-80 transition"
            >
              Privacy Policy
            </button>
            .
          </p>

          {/* Full Privacy Policy Link */}
          <div className="mt-4 pt-4 border-t border-border/30">
            <Link
              href="/privacy-policy"
              target="_self"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground hover:text-foreground transition-colors mx-auto"
            >
              <span>View full privacy policy</span>
              <ExternalLink size={12} />
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
