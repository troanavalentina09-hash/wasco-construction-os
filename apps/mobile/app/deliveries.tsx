import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Button, Card, Loading, Muted } from "@/components/ui";
import { useSession } from "@/context/session-provider";
import { colors } from "@/lib/theme";
import { isOnline } from "@/lib/offline";
import { supabase } from "@/lib/supabase";

type Order = {
  id: string;
  code: string;
  supplier: string;
  status: string;
  expected_date: string | null;
  currency: string;
  total_value: number | null;
  projects?: { name?: string | null } | { name?: string | null }[] | null;
  purchase_order_items?: { id: string; description: string; unit: string; quantity: number; received_qty: number }[] | null;
};

function projectName(order: Order) {
  const relation = order.projects;
  return Array.isArray(relation) ? relation[0]?.name ?? "Fără proiect" : relation?.name ?? "Fără proiect";
}

function money(value: number | null, currency: string) {
  return new Intl.NumberFormat("ro-RO", { style: "currency", currency: currency || "RON", maximumFractionDigits: 2 }).format(Number(value ?? 0));
}

export default function Deliveries() {
  const { context } = useSession();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!context) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("purchase_orders")
      .select("id,code,supplier,status,expected_date,currency,total_value,projects(name),purchase_order_items(id,description,unit,quantity,received_qty)")
      .eq("company_id", context.companyId)
      .in("status", ["ordered", "partial"])
      .order("expected_date", { ascending: true })
      .limit(100);
    if (error) Alert.alert("Livrări", error.message);
    setOrders((data ?? []) as Order[]);
    setLoading(false);
  }, [context]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));
  if (!context || loading) return <Loading label="Încarc livrările..." />;

  async function receive(order: Order) {
    if (!(await isOnline())) {
      Alert.alert("Este necesar internet", "Recepția actualizează tranzacțional stocurile și trebuie confirmată online.");
      return;
    }
    Alert.alert(
      "Recepție integrală",
      `Confirmi recepția integrală pentru ${order.code} · ${order.supplier}? Stocurile vor fi actualizate.`,
      [
        { text: "Anulează", style: "cancel" },
        {
          text: "Recepționează",
          style: "default",
          onPress: () => {
            setBusy(order.id);
            void supabase.rpc("receive_purchase_order", { p_order_id: order.id }).then(({ error }) => {
              setBusy(null);
              if (error) Alert.alert("Recepție nereușită", error.message);
              else {
                Alert.alert("Recepționat", "Comanda a fost recepționată și stocurile au fost actualizate.");
                void load();
              }
            });
          },
        },
      ],
    );
  }

  return (
    <ScrollView style={s.page} contentContainerStyle={s.content}>
      <Text style={s.kicker}>ACHIZIȚII · TEREN</Text>
      <Text style={s.title}>Livrări & recepții</Text>
      <Muted>Confirmă recepția materialelor direct din șantier. Recepția integrală actualizează automat stocurile.</Muted>

      {orders.length === 0 ? (
        <Card><Text style={s.empty}>Nu sunt comenzi deschise pentru recepție.</Text></Card>
      ) : orders.map((order) => {
        const items = order.purchase_order_items ?? [];
        const isOpen = expanded === order.id;
        return (
          <Card key={order.id}>
            <Pressable onPress={() => setExpanded(isOpen ? null : order.id)}>
              <View style={s.row}>
                <View style={{ flex: 1 }}>
                  <Text style={s.code}>{order.code}</Text>
                  <Text style={s.supplier}>{order.supplier}</Text>
                  <Text style={s.meta}>{projectName(order)} · livrare {order.expected_date ?? "fără termen"}</Text>
                </View>
                <Text style={s.total}>{money(order.total_value, order.currency)}</Text>
              </View>
              <Text style={s.expand}>{isOpen ? "Ascunde pozițiile" : `Vezi ${items.length} poziții`}</Text>
            </Pressable>

            {isOpen ? (
              <View style={s.items}>
                {items.map((item) => (
                  <View key={item.id} style={s.item}>
                    <Text style={s.itemName}>{item.description}</Text>
                    <Text style={s.itemQty}>{Number(item.received_qty ?? 0)} / {Number(item.quantity ?? 0)} {item.unit}</Text>
                  </View>
                ))}
              </View>
            ) : null}

            <Button title={busy === order.id ? "Se recepționează..." : "Recepționează integral"} disabled={busy === order.id} onPress={() => void receive(order)} />
          </Card>
        );
      })}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 80, gap: 12 },
  kicker: { fontSize: 10, fontWeight: "900", letterSpacing: 1.5, color: colors.cyanDark },
  title: { fontSize: 27, lineHeight: 33, fontWeight: "900", color: colors.text },
  row: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
  code: { fontSize: 11, fontWeight: "900", color: colors.cyanDark },
  supplier: { marginTop: 3, fontSize: 17, fontWeight: "900", color: colors.text },
  meta: { marginTop: 4, fontSize: 11, color: colors.muted },
  total: { fontSize: 12, fontWeight: "900", color: colors.text },
  expand: { marginTop: 10, fontSize: 11, fontWeight: "900", color: colors.cyanDark },
  items: { marginVertical: 12, borderTopWidth: 1, borderColor: colors.border },
  item: { paddingVertical: 9, borderBottomWidth: 1, borderColor: colors.border, flexDirection: "row", gap: 10 },
  itemName: { flex: 1, fontSize: 12, fontWeight: "700", color: colors.text },
  itemQty: { fontSize: 11, fontWeight: "900", color: colors.muted },
  empty: { textAlign: "center", color: colors.muted, fontWeight: "700" },
});
