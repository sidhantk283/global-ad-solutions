"use client";

import { useRouter } from "next/navigation";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useEnquiryCart, type CartItem } from "./enquiry-cart";

export function RequestHoardingButton({ item }: { item: CartItem }) {
  const { add } = useEnquiryCart();
  const router = useRouter();
  return (
    <Button
      variant="gold"
      size="lg"
      className="w-full"
      onClick={() => {
        add(item);
        router.push("/enquiry");
      }}
    >
      <Send className="size-4" /> Request this hoarding
    </Button>
  );
}
