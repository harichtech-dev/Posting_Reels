"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Check, Rocket, UserCircle, Building2 } from "lucide-react";
import toast from "react-hot-toast";

const plans = [
  {
    tier: "starter",
    name: "Starter",
    icon: UserCircle,
    socialProfiles: 1,
    price: "Free for 14 days",
    color: "#7F7F7F",
    features: [
      "1 social profile",
      "5 posts/day",
      "Basic scheduling",
      "Email support",
    ],
  },
  {
    tier: "personal",
    name: "Personal",
    icon: Rocket,
    socialProfiles: 5,
    price: "Free for 14 days",
    color: "#0A66C2",
    popular: true,
    features: [
      "5 social profiles",
      "20 posts/day",
      "AI content suggestions",
      "Bulk scheduling",
      "Priority support",
    ],
  },
  {
    tier: "agency",
    name: "Agency",
    icon: Building2,
    socialProfiles: 25,
    price: "Free for 14 days",
    color: "#1877F2",
    features: [
      "25 social profiles",
      "Unlimited posts",
      "Team collaboration",
      "Analytics dashboard",
      "Dedicated support",
      "Custom branding",
    ],
  },
];

export default function PlanSelectionPage() {
  const router = useRouter();
  const [selectedTier, setSelectedTier] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSelectPlan = async (tier: string) => {
    setSelectedTier(tier);
    setLoading(true);

    try {
      const res = await fetch("/api/onboarding/select-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tier }),
      });

      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error || "Failed to select plan");
        return;
      }

      toast.success(`${plans.find((p) => p.tier === tier)?.name} plan selected!`);
      router.push("/onboarding/connect-accounts");
    } catch {
      toast.error("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen min-h-[100dvh] flex items-center justify-center px-4 py-8"
      style={{ backgroundColor: "#FFFFFF" }}
    >
      <div className="w-full max-w-4xl space-y-8 animate-fade-in">
        <div className="text-center space-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold" style={{ color: "#1A1A1A" }}>
            Choose your plan
          </h1>
          <p className="text-sm" style={{ color: "#7F7F7F" }}>
            Start with a 14-day free trial. No credit card required.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
          {plans.map((plan) => {
            const Icon = plan.icon;
            const isSelected = selectedTier === plan.tier;

            return (
              <Card
                key={plan.tier}
                className={`relative p-5 sm:p-6 transition-all duration-200 cursor-pointer ${
                  plan.popular ? "ring-2" : ""
                }`}
                style={{
                  borderColor: plan.popular ? plan.color : "#E5E5E5",
                  ...(plan.popular
                    ? { ringColor: plan.color }
                    : {}),
                }}
                onClick={() => !loading && handleSelectPlan(plan.tier)}
              >
                {plan.popular && (
                  <span
                    className="absolute -top-3 left-1/2 -translate-x-1/2 text-[10px] font-semibold px-3 py-1 rounded-full text-white"
                    style={{ backgroundColor: plan.color }}
                  >
                    Most Popular
                  </span>
                )}

                <div className="text-center space-y-3">
                  <div
                    className="w-12 h-12 rounded-xl flex items-center justify-center mx-auto"
                    style={{ backgroundColor: `${plan.color}15`, color: plan.color }}
                  >
                    <Icon className="w-6 h-6" />
                  </div>

                  <div>
                    <h3 className="text-lg font-semibold" style={{ color: "#1A1A1A" }}>
                      {plan.name}
                    </h3>
                    <p className="text-2xl font-bold mt-1" style={{ color: plan.color }}>
                      {plan.socialProfiles}
                    </p>
                    <p className="text-[11px]" style={{ color: "#7F7F7F" }}>
                      social profile{plan.socialProfiles > 1 ? "s" : ""}
                    </p>
                  </div>

                  <p className="text-xs font-medium" style={{ color: "#7F7F7F" }}>
                    {plan.price}
                  </p>

                  <div className="space-y-1.5 pt-2">
                    {plan.features.map((feature) => (
                      <div key={feature} className="flex items-center gap-2 text-xs" style={{ color: "#555555" }}>
                        <Check className="w-3.5 h-3.5 shrink-0" style={{ color: plan.color }} />
                        <span>{feature}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <Button
                  loading={loading && isSelected}
                  className="w-full mt-4"
                  style={{ backgroundColor: plan.color, color: "#FFFFFF" }}
                >
                  Start free trial
                </Button>
              </Card>
            );
          })}
        </div>

        <p className="text-center text-xs" style={{ color: "#B0B0B0" }}>
          You can upgrade or downgrade your plan at any time from Settings.
        </p>
      </div>
    </div>
  );
}
