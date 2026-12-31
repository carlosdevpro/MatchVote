import { useEffect, useRef, useState } from "react";
import { Text, TextInput, View, ActivityIndicator, StyleSheet, Modal, Pressable, ScrollView } from "react-native";
import { supabase } from "../lib/supabase";
import { useAppTheme } from "../hooks/useAppTheme";
import ActionButton from "./ActionButton";

type Player = { is_test_player?: boolean; id: string; first_name: string; last_name: string; registration_number: string | null; registration_status: string; date_of_birth: string | null; active_memberships: number; archived_memberships: number; linked_accounts: number };
type Detail = { player: Player; memberships: { id: string; team_name: string; season: string; status: string }[]; linked_accounts: { id: string; first_name: string; last_name: string; relationship: string; status: string }[] };
type Preview = { deletion_permitted?: boolean; player_id: string; preliminary_checks_passed: boolean; is_test_player?: boolean; counts: Record<string, number>; blockers: string[]; development_deletion_enabled: boolean };
const PAGE = 50;
const REASONS = [
  ["added_by_mistake", "Player added by mistake"],
  ["duplicate_identity", "Duplicate identity"],
  ["data_erasure_request", "Data erasure request"],
  ["test_data_cleanup", "Test data cleanup"],
  ["other", "Other"],
] as const;
export default function AdminPermanentPlayers() {
  const { theme } = useAppTheme();
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [filter, setFilter] = useState("All");
  const [selected, setSelected] = useState<string | null>(null);
  const [showAllCounts, setShowAllCounts] = useState(false);
  const [previewRequested, setPreviewRequested] = useState(false);
  const [players, setPlayers] = useState<Player[]>([]);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [reason, setReason] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [notice, setNotice] = useState("");
  const deletionLock = useRef(false);
  const expected = detail ? `DELETE ${detail.player.first_name} ${detail.player.last_name}` : "";
  const testCleanup = detail?.player.is_test_player === true;
  const eligible = !!selected && detail?.player.id === selected && preview?.player_id === selected && preview.deletion_permitted === true && preview.preliminary_checks_passed === true && preview.blockers.length === 0;
  async function deletePlayer() {
    if (deletionLock.current || loading || !eligible || confirmation !== expected || !selected || (!testCleanup && !reason)) return;
    deletionLock.current = true;
    setDeleting(true); setDeleteError("");
    try {
      const result = testCleanup
        ? await supabase.functions.invoke("admin-delete-test-player", { body: { player_id: selected, confirmation } })
        : await supabase.rpc("pba_admin_erase_unregistered_player", { p_player_id: selected, p_confirmation: confirmation, p_reason: reason });
      if (result.error || result.data?.success !== true || result.data?.cleanup_status !== "completed" || result.data?.player_id !== selected) throw new Error(testCleanup ? "Cleanup was not confirmed. Retry the same player or contact support; documents may already have been removed." : "Deletion was not confirmed. Refresh the directory and preview before retrying.");
      setNotice(`${detail?.player.first_name} ${detail?.player.last_name} permanently deleted.`);
      setSelected(null); setDetail(null); setPreview(null); setPreviewRequested(false); setConfirmation(""); setReason(""); setPage(0); setRetry(v => v + 1);
    } catch (err) { setDeleteError(err instanceof Error ? err.message : "Cleanup not confirmed."); }
    finally { deletionLock.current = false; setDeleting(false); }
  }
  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true); setError(""); setPlayers([]);
      try {
        const result = await supabase.rpc("pba_admin_list_players", { p_search: query, p_limit: PAGE, p_offset: page * PAGE });
        if (result.error || !Array.isArray(result.data)) throw new Error("Unable to load player directory.");
        if (active) setPlayers(result.data as Player[]);
      } catch (err) { if (active) setError(err instanceof Error ? err.message : "Request failed."); }
      finally { if (active) setLoading(false); }
    }
    const timer = setTimeout(() => { void load(); }, 0);
    return () => { active = false; clearTimeout(timer); };
  }, [query, page, retry]);
  const [detailRetry, setDetailRetry] = useState(0);
  useEffect(() => {
    if (!selected) return;
    let active = true;
    async function load() {
      setLoading(true); setError("");
      try {
        const result = await supabase.rpc("pba_admin_get_player", { p_player_id: selected });
        if (result.error || !result.data?.player) throw new Error("Unable to load player details.");
        if (active) setDetail(result.data as Detail);
        if (previewRequested && active) {
          const previewResult = await supabase.rpc(result.data.player.is_test_player === true ? "pba_admin_player_deletion_preview" : "pba_admin_erasure_preview", { p_player_id: selected });
          if (previewResult.error || !previewResult.data?.counts) throw new Error("Unable to load deletion preview.");
          if (active) setPreview(previewResult.data as Preview);
        }
      } catch (err) { if (active) setError(err instanceof Error ? err.message : "Request failed."); }
      finally { if (active) setLoading(false); }
    }
    const timer = setTimeout(() => { void load(); }, 0);
    return () => { active = false; clearTimeout(timer); };
  }, [selected, previewRequested, detailRetry]);
  function close() { if (deletionLock.current) return; setConfirmation(""); setReason(""); setDeleteError(""); setSelected(null); setPreviewRequested(false); setDetail(null); setPreview(null); setError(""); setLoading(false); }
  const visible = players.filter(p => filter === "All" || (filter === "Test players" && p.is_test_player === true) || (filter === "Verified" && p.registration_status === "verified") || (filter === "Provisional" && p.registration_status !== "verified") || (filter === "Archived memberships" && p.archived_memberships > 0));
  const textStyle = { color: theme.text };
  const card = [styles.card, { borderColor: theme.border, backgroundColor: theme.surface }];
  return <View style={styles.container}>
    <Text style={[styles.heading, textStyle]}>Manage Permanent Players</Text>
    {!!notice && <Text accessibilityRole="alert" style={{ color: theme.success }}>{notice}</Text>}
    {<>
      <TextInput value={search} onChangeText={setSearch} placeholder="Player name or PBA number" placeholderTextColor={theme.secondaryText} style={[styles.input, textStyle, { borderColor: theme.border }]} autoCorrect={false} />
      <ActionButton label="Search" onPress={() => { setPage(0); setQuery(search.trim()); setRetry(v => v + 1); }} />
      <Text style={textStyle}>Filter current page</Text>
      <View style={styles.filters}>{ ["All", "Verified", "Provisional", "Archived memberships", "Test players"].map(value => <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: value === filter }} onPress={() => setFilter(value)} style={[styles.chip, { borderColor: theme.border, backgroundColor: value === filter ? theme.primary : theme.surface }]}><Text style={{ color: value === filter ? theme.onPrimary : theme.text }}>{value === "Archived memberships" ? "Archived" : value}</Text></Pressable>) }</View>
    </>}
    {!selected && loading && <ActivityIndicator color={theme.primary} />}
    {!selected && !!error && <><Text accessibilityRole="alert" style={{ color: theme.danger }}>{error}</Text><ActionButton label="Retry" onPress={() => setRetry(v => v + 1)} /></>}
    {(selected || (!loading && !error)) && <>
      <Text style={textStyle}>Page {page + 1} · {visible.length} matching players</Text>
      <View style={{ borderTopWidth: 1, borderColor: theme.border }}>
      {visible.map(p => <Pressable key={p.id} accessibilityRole="button" onPress={() => { setDetail(null); setPreview(null); setError(""); setLoading(true); setShowAllCounts(false); setConfirmation(""); setReason(""); setDeleteError(""); setNotice(""); setSelected(p.id); }} style={[styles.playerRow, { borderColor: theme.border }]}>
        <View style={{ flex: 1, gap: 3 }}><Text style={[styles.rowName, textStyle]}>{p.first_name} {p.last_name}</Text>
        <Text style={{ color: theme.secondaryText }}>{p.registration_number ?? "No PBA number"} · {p.registration_status === "verified" ? "Verified" : "Provisional"}</Text>
        <Text style={{ color: p.is_test_player === true ? theme.warning : theme.secondaryText, fontSize: 12 }}>{p.is_test_player === true ? "Test player" : p.is_test_player === false ? "Permanent player" : "Designation unavailable"}</Text>
        <Text style={{ color: theme.secondaryText, fontSize: 12 }}>{p.active_memberships} active · {p.archived_memberships} archived</Text></View>
        <Text style={{ color: theme.secondaryText, fontSize: 24 }}>›</Text>
      </Pressable>)}
      </View>
      {!visible.length && <Text style={textStyle}>No matching players on this page.</Text>}
      {page > 0 && <ActionButton label="Previous page" onPress={() => setPage(v => v - 1)} />}
      {players.length === PAGE && <ActionButton label="Next page" onPress={() => setPage(v => v + 1)} />}
    </>}
    <Modal visible={selected !== null} transparent animationType="fade" onRequestClose={close}>
      <View style={styles.overlay}><View accessibilityViewIsModal style={[styles.modal, { backgroundColor: theme.surface }]}>
        <View style={styles.modalHeader}><Text style={[styles.title, textStyle, { flex: 1 }]}>{detail && detail.player.id === selected ? `${detail.player.first_name} ${detail.player.last_name}` : "Player details"}</Text><Pressable accessibilityRole="button" accessibilityLabel="Close player details" onPress={close} style={styles.chip}><Text style={[textStyle, { fontSize: 24 }]}>×</Text></Pressable></View>
        <ScrollView contentContainerStyle={{ gap: 12, paddingBottom: 12 }}>
        {loading && <ActivityIndicator color={theme.primary} />}
        {!!error && <><Text accessibilityRole="alert" style={{ color: theme.danger }}>{error}</Text><ActionButton label="Retry" disabled={deleting} onPress={() => setDetailRetry(v => v + 1)} /></>}
    {selected && detail?.player.id === selected && <>
      <View style={card}><Text style={[styles.title, textStyle]}>{detail.player.first_name} {detail.player.last_name}</Text>
        <Text style={{ color: detail.player.is_test_player === true ? theme.warning : theme.secondaryText, fontWeight: "700" }}>{detail.player.is_test_player === true ? "Test player" : detail.player.is_test_player === false ? "Permanent player" : "Designation unavailable"}</Text>
        <Text style={textStyle}>PBA number: {detail.player.registration_number ?? "Not assigned"}</Text>
        <Text style={textStyle}>Registration: {detail.player.registration_status}</Text>
        <Text style={textStyle}>Date of birth: {detail.player.date_of_birth?.split("-").reverse().join("/") ?? "Not recorded"}</Text>
      </View>
      <View style={card}><Text style={[styles.title, textStyle]}>Team memberships</Text>{detail.memberships.map(m => <Text key={m.id} style={textStyle}>{m.team_name} · {m.season} · {m.status}</Text>)}{!detail.memberships.length && <Text style={textStyle}>No memberships</Text>}</View>
      <View style={card}><Text style={[styles.title, textStyle]}>Linked accounts</Text>{detail.linked_accounts.map(a => <Text key={a.id} style={textStyle}>{a.first_name} {a.last_name} · {a.relationship} · {a.status}</Text>)}{!detail.linked_accounts.length && <Text style={textStyle}>No linked accounts</Text>}</View>
      <ActionButton label="Preview deletion consequences" variant="neutral" disabled={loading || deleting} onPress={() => { setPreview(null); setConfirmation(""); setReason(""); setPreviewRequested(true); setDetailRetry(v => v + 1); }} />
      {preview && <View style={card}><Text style={[styles.title, textStyle]}>Deletion preview</Text>{Object.entries(preview.counts).filter(([, value]) => showAllCounts || value !== 0).map(([key, value]) => <Text key={key} style={textStyle}>{key.replace(/_/g, " ")}: {value}</Text>)}<ActionButton label={showAllCounts ? "Hide zero-count records" : "Show full breakdown"} variant="neutral" onPress={() => setShowAllCounts(v => !v)} />{preview.blockers.map((b, i) => <Text key={i} style={{ color: theme.danger }}>{b}</Text>)}{eligible ? <><Text style={{ color: theme.danger }}>This permanently removes the player identity and eligible associated records. This cannot be undone.</Text>{!testCleanup && <><Text style={textStyle}>Reason for deletion (required)</Text><View style={styles.filters}>{REASONS.map(([value, label]) => <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: reason === value }} disabled={deleting} onPress={() => setReason(value)} style={[styles.chip, { borderColor: theme.border, backgroundColor: reason === value ? theme.primary : theme.surface }]}><Text style={{ color: reason === value ? theme.onPrimary : theme.text }}>{label}</Text></Pressable>)}</View></>}<Text style={textStyle}>Type {expected} to confirm.</Text><TextInput value={confirmation} onChangeText={setConfirmation} editable={!deleting} autoCorrect={false} autoCapitalize="none" style={[styles.input, textStyle, { borderColor: theme.border }]} /><Pressable accessibilityRole="button" disabled={loading || deleting || confirmation !== expected || (!testCleanup && !reason)} onPress={() => void deletePlayer()} style={[styles.chip, { borderColor: theme.danger, opacity: loading || deleting || confirmation !== expected || (!testCleanup && !reason) ? 0.5 : 1 }]}><Text style={{ color: theme.danger, fontWeight: "700" }}>{deleting ? "Deleting…" : testCleanup ? "Permanently delete test player" : "Permanently delete player"}</Text></Pressable></> : <Text style={{ color: theme.danger }}>Permanent deletion is locked or safety checks have not passed.</Text>}{!!deleteError && <Text accessibilityRole="alert" style={{ color: theme.danger }}>{deleteError}</Text>}</View>}
    </>}
        </ScrollView><ActionButton label="Close" variant="neutral" disabled={deleting} onPress={close} />
      </View></View>
    </Modal>
  </View>;
}
const styles = StyleSheet.create({ filters: { flexDirection: "row", flexWrap: "wrap", gap: 6 }, chip: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8 }, playerRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, borderBottomWidth: 1 }, rowName: { fontSize: 16, fontWeight: "700" }, overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "center", alignItems: "center", padding: 16 }, modal: { width: "100%", maxWidth: 520, maxHeight: "90%", borderRadius: 14, padding: 16, gap: 12 }, modalHeader: { flexDirection: "row", alignItems: "center", gap: 8 }, container: { gap: 12, width: "100%" }, heading: { fontSize: 25, fontWeight: "800" }, title: { fontSize: 18, fontWeight: "700" }, card: { borderWidth: 1, borderRadius: 12, padding: 14, gap: 8 }, input: { borderWidth: 1, borderRadius: 10, padding: 12 } });
