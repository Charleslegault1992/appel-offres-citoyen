import "server-only";
import { stripe } from "@/lib/stripe";
import { prisma } from "@/lib/prisma";
import { env } from "@/lib/env";
import type { Order, OrderItem } from "@prisma/client";

/**
 * Crée une session Stripe Checkout pour une commande PENDING.
 * RM-05 : la commande reste PENDING — seul le webhook la passe à PAID.
 * ENF-01 : aucune donnée de carte stockée, Stripe Checkout uniquement.
 */
export async function creerSessionCheckout(
  order: Order & { items: OrderItem[] },
  customerEmail: string
): Promise<string> {
  const lineItems = order.items.map((item) => ({
    price_data: {
      currency: "cad",
      product_data: {
        name: item.productNameSnapshot,
      },
      unit_amount: item.unitPriceCents + Math.round(item.gstCents / item.quantity) + Math.round(item.qstCents / item.quantity),
    },
    quantity: item.quantity,
  }));

  const session = await stripe.checkout.sessions.create(
    {
      mode: "payment",
      customer_email: customerEmail,
      line_items: lineItems,
      metadata: { orderId: order.id },
      success_url: `${env.NEXT_PUBLIC_APP_URL}/checkout/succes?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${env.NEXT_PUBLIC_APP_URL}/checkout/annulation`,
      expires_at: Math.floor(Date.now() / 1000) + 30 * 60,
    },
    { idempotencyKey: `order_${order.id}` }
  );

  await prisma.order.update({
    where: { id: order.id },
    data: { stripeCheckoutSessionId: session.id },
  });

  return session.url!;
}
