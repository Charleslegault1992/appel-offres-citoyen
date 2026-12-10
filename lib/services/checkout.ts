import "server-only";
import { stripe } from "@/lib/stripe";
import { prisma } from "@/lib/prisma";
import { construireLignesStripe, verifierSommeLignes } from "./lignes-stripe";
import type { Order, OrderItem } from "@prisma/client";

/**
 * Récupère la commande liée à une session Stripe Checkout.
 * RM-05 : ne modifie jamais le statut — lecture seule.
 * Vérifie que la commande appartient bien à l'utilisateur connecté.
 */
export async function obtenirCommandeParSession(
  sessionId: string,
  contractorId: string
): Promise<(Order & { items: OrderItem[] }) | null> {
  if (!sessionId.startsWith("cs_")) return null;

  let session;
  try {
    session = await stripe.checkout.sessions.retrieve(sessionId);
  } catch {
    return null;
  }

  const orderId = session.metadata?.orderId;
  if (!orderId) return null;

  return prisma.order.findFirst({
    where: { id: orderId, contractorId },
    include: { items: true },
  });
}

/**
 * Récupère l'heure d'expiration d'une session Stripe Checkout.
 * Retourne un timestamp Unix (secondes) ou null si la session est invalide.
 */
export async function obtenirExpirationSession(
  sessionId: string
): Promise<number | null> {
  if (!sessionId.startsWith("cs_")) return null;

  try {
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    return session.expires_at;
  } catch {
    return null;
  }
}

/**
 * Crée une session Stripe Checkout pour une commande PENDING.
 * RM-05 : la commande reste PENDING — seul le webhook la passe à PAID.
 * ENF-01 : aucune donnée de carte stockée, Stripe Checkout uniquement.
 */
export async function creerSessionCheckout(
  order: Order & { items: OrderItem[] },
  customerEmail: string,
  origin: string
): Promise<string> {
  try {
    const lineItems = construireLignesStripe(order.items);
    verifierSommeLignes(lineItems, order.totalCents);
    const session = await stripe.checkout.sessions.create(
      {
        mode: "payment",
        customer_email: customerEmail,
        client_reference_id: order.id,
        line_items: lineItems,
        metadata: { orderId: order.id },
        success_url: `${origin}/checkout/succes?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}/checkout/annulation?session_id={CHECKOUT_SESSION_ID}`,
        expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
      },
      { idempotencyKey: `order_${order.id}` }
    );

    await prisma.order.update({
      where: { id: order.id },
      data: { stripeCheckoutSessionId: session.id },
    });

    return session.url!;
  } catch (error) {
    await prisma.order.updateMany({
      where: { id: order.id, status: "PENDING" },
      data: { status: "CANCELED" },
    });
    throw error;
  }
}
