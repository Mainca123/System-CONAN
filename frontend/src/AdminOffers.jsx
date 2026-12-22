import React, { useState } from "react";
import { api, money } from "./api";
import { useResource } from "./useResource";
import { StatusBadge, usePortalList, usePortalRoute } from "./PortalCommon";
import { formatNumber, formatPortalDate, fromVietnamDateTimeLocal, labelFor, toVietnamDateTimeLocal } from "./portalLabels";
import { AdminForm, AdminList, ChildHeader, CopyValue, Details, Options, RecordView, ResourceState, matches, useAdminAction } from "./Admin";

const promotions = "admin/promotions";
const vouchers = "vouchers/admin";
const scopes = ["BOOK", "GENRE", "AUTHOR"];
const visibility = ["PUBLIC", "CLAIM_REQUIRED", "PRIVATE"];
const states = ["DRAFT", "SCHEDULED", "ACTIVE", "PAUSED", "EXPIRED", "EXHAUSTED"];
const availability = ["Đã tắt", "Chưa đến ngày áp dụng", "Đã hết hạn", "Đã hết lượt", "Đang áp dụng"];
const amount = value => value === "" || value == null ? null : Number(value);
const benefit = row => row.discountType === "PERCENT" ? formatNumber(row.discountValue) + "%" : money(row.discountValue);
const usage = row => formatNumber(row.usedCount) + " / " + (row.usageLimit == null ? "Không giới hạn" : formatNumber(row.usageLimit));
const editable = row => ["DRAFT", "PAUSED"].includes(row.status);

function availabilityOf(row) {
  if (!row.active) return availability[0];
  if (Date.now() < Date.parse(row.startDate)) return availability[1];
  if (Date.now() > Date.parse(row.endDate)) return availability[2];
  return row.quantity <= 0 ? availability[3] : availability[4];
}

function campaignBadge(state, stored = false) {
  const tone = { ACTIVE: "success", SCHEDULED: "info", PAUSED: "warning", EXHAUSTED: "danger", EXPIRED: "danger" };
  return <StatusBadge tone={tone[state]}>{stored && state === "ACTIVE" ? "Đã kích hoạt" : labelFor("promotion", state)}</StatusBadge>;
}

function voucherBadge(row) {
  const state = availabilityOf(row);
  return <StatusBadge tone={state === availability[4] ? "success" : state === availability[1] ? "info" : "warning"}>{state}</StatusBadge>;
}

function dates(fields, row) {
  // Leave untouched instants intact, including seconds the minute picker does not display.
  const instant = (local, original) => original && local === toVietnamDateTimeLocal(original) ? original : fromVietnamDateTimeLocal(local);
  const startAt = instant(fields.start, row?.startAt);
  const endAt = instant(fields.end, row?.endAt);
  if (!startAt || !endAt || Date.parse(endAt) <= Date.parse(startAt)) throw new Error("Thời điểm kết thúc phải sau thời điểm bắt đầu.");
  return { startAt, endAt };
}

function DiscountFields({ row, voucher = false }) {
  const [type, setType] = useState(row?.discountType || "PERCENT");
  const [now] = useState(Date.now);
  const percent = type === "PERCENT";
  const bounds = voucher ? {} : { min: "2000-01-01T07:00", max: "2101-01-01T06:59" };
  return <>
    <div className="admin-columns">
      <label>Cách giảm giá<select name="discountType" value={type} onChange={e => setType(e.target.value)}>
        <Options domain="discount" values={["PERCENT", voucher ? "AMOUNT" : "FIXED_AMOUNT"]} />
      </select></label>
      <label>{percent ? "Mức giảm (%)" : "Số tiền giảm (₫)"}
        <input name="discountValue" type="number" required min={percent ? 0.01 : 1} max={percent ? 90 : voucher ? undefined : 1000000000}
          step={percent ? 0.01 : 1} defaultValue={row?.discountValue ?? 10} /></label>
      {voucher && <>
        <label>Giá trị sách đủ điều kiện tối thiểu (₫)<input name="minOrderValue" type="number" min="0" required defaultValue="0" /></label>
        {percent && <label>Số tiền giảm tối đa (₫)<input name="maxDiscountAmount" type="number" min="1" placeholder="Không giới hạn" /></label>}
      </>}
    </div>
    <p className="field-hint">Giờ Việt Nam (UTC+7)</p>
    <div className="admin-columns">
      <label>Bắt đầu áp dụng<input type="datetime-local" name="start" required {...bounds} defaultValue={toVietnamDateTimeLocal(row?.startAt || now)} /></label>
      <label>Kết thúc áp dụng<input type="datetime-local" name="end" required {...bounds} defaultValue={toVietnamDateTimeLocal(row?.endAt || now + 30 * 86400000)} /></label>
    </div>
  </>;
}

function TargetPicker({ catalog, initial, selection, setSelection }) {
  const genresResource = useResource("catalog/genres");
  const [query, setQuery] = useState("");
  const { type, values } = selection;
  const [selectedOnly, setSelectedOnly] = useState(false);
  const selectedKeys = new Set(values.map(value => value.toLowerCase()));
  const choices = new Map();
  if (type === "GENRE") {
    for (const item of genresResource.data || []) {
      const value = item.name;
      if (!value || choices.has(value.toLowerCase())) continue;
      choices.set(value.toLowerCase(), { value, label: value });
    }
  }
  for (const book of catalog.data || []) {
    const value = type === "BOOK" ? String(book.id) : type === "AUTHOR" ? book.author : book.genre;
    if (!value || choices.has(value.toLowerCase())) continue;
    choices.set(value.toLowerCase(), { value, label: type === "BOOK" ? book.title + " (#" + value + ")" : value });
  }
  for (const item of initial || []) {
    const value = String(item.targetValue);
    if (item.targetType === type && !choices.has(value.toLowerCase())) {
      choices.set(value.toLowerCase(), { value, label: value + " (không còn trong danh mục)" });
    }
  }
  const visible = [...choices.values()].filter(item => (!selectedOnly || !values.length || selectedKeys.has(item.value.toLowerCase())) && matches(query, item.label)).sort((a, b) => a.label.localeCompare(b.label, "vi"));
  return <>
    <label>Đối tượng áp dụng<select value={type} onChange={e => {
      setSelection({ type: e.target.value, values: [] });
      setQuery("");
      setSelectedOnly(false);
    }}><Options domain="target" values={scopes} /></select></label>
    <ResourceState resource={catalog} label="danh mục" />
    <fieldset>
      <legend>Chọn {labelFor("target", type).toLowerCase()} · Đã chọn {values.length}/500</legend>
      <label>Tìm {labelFor("target", type).toLowerCase()}<input type="search" value={query} onChange={e => setQuery(e.target.value)} /></label>
      {values.length > 0 && <button type="button" aria-pressed={selectedOnly} onClick={() => setSelectedOnly(!selectedOnly)}>
        {selectedOnly ? "Hiện tất cả" : "Chỉ hiện mục đã chọn"}
      </button>}
      <div className="admin-picker">
        {visible.map(({ value, label }) => {
          const selected = selectedKeys.has(value.toLowerCase());
          return <label key={value}><input type="checkbox" checked={selected} disabled={!selected && values.length >= 500}
            onChange={() => setSelection({ type, values: selected ? values.filter(key => key.toLowerCase() !== value.toLowerCase()) : [...values, value] })} />{label}</label>;
        })}
        {!visible.length && !catalog.loading && <p>Không tìm thấy lựa chọn phù hợp.</p>}
      </div>
    </fieldset>
  </>;
}

function CampaignForm({ row, catalog, reload }) {
  const { setDirty } = usePortalRoute();
  const [selection, setSelection] = useState(() => ({
    type: row?.targets?.[0]?.targetType || "BOOK", values: row?.targets?.map(item => String(item.targetValue)) || [],
  }));
  const [latest, setLatest] = useState(null);
  const [loadError, setLoadError] = useState("");
  async function compare() {
    try {
      const data = await api(promotions);
      const current = data.find(item => item.id === row.id);
      if (!current) throw new Error("Chiến dịch không còn trong danh sách.");
      setLatest(current);
      setLoadError("");
    } catch (error) { setLoadError(error.message); }
  }
  async function save(fields) {
    const name = fields.name.trim();
    if (!name) throw new Error("Vui lòng nhập tên chiến dịch.");
    if (!selection.values.length) throw new Error("Vui lòng chọn ít nhất một đối tượng áp dụng.");
    const body = {
      name, description: fields.description.trim(), discountType: fields.discountType, discountValue: Number(fields.discountValue),
      ...dates(fields, row), priority: Number(fields.priority), usageLimit: amount(fields.usageLimit),
      targets: selection.values.map(targetValue => ({ targetType: selection.type, targetValue })),
    };
    if (row) body.version = row.version;
    let saved;
    try {
      saved = await api(row ? promotions + "/" + row.id : promotions, row ? "PUT" : "POST", body);
    } catch (error) {
      if (row && error.status === 409) error.message = "Chiến dịch vừa được người khác cập nhật. Hãy tải lại để so sánh.";
      throw error;
    }
    return { message: row ? "Đã lưu thay đổi chiến dịch." : "Đã lưu bản nháp chiến dịch.", reload, target: { view: "detail", id: saved?.id ?? row.id } };
  }
  return <AdminForm title={row ? "Chỉnh sửa chiến dịch" : "Tạo chiến dịch"} save={save}
    submit={row ? "Lưu thay đổi" : "Lưu bản nháp"} disabled={catalog.loading || !!catalog.error}
    conflict={row && <div>
      <button type="button" onClick={compare}>Tải lại để so sánh</button>
      {loadError && <p role="alert">{loadError}</p>}
      {latest && <>
        <p>Phiên bản {latest.version} · {latest.name} · {benefit(latest)} · {formatPortalDate(latest.startAt)} – {formatPortalDate(latest.endAt)}</p>
        <button type="button" onClick={() => { setDirty(false); reload(); }}>Bỏ bản đang sửa và tải phiên bản mới</button>
      </>}
    </div>}>
    <label>Tên chiến dịch<input name="name" required maxLength={150} defaultValue={row?.name} /></label>
    <label>Mô tả<textarea name="description" maxLength={500} defaultValue={row?.description} /></label>
    <DiscountFields row={row} />
    <div className="admin-columns">
      <label>Mức ưu tiên (0–1.000)<input name="priority" type="number" min="0" max="1000" required defaultValue={row?.priority ?? 0} /></label>
      <label>Số lượt áp dụng tối đa<input name="usageLimit" type="number" min={Math.max(1, row?.usedCount || 0)} max="1000000" defaultValue={row?.usageLimit} placeholder="Không giới hạn" /></label>
    </div>
    <p className="field-hint">Khi giá bằng nhau, số lớn hơn được ưu tiên.</p>
    <TargetPicker catalog={catalog} initial={row?.targets} selection={selection} setSelection={setSelection} />
  </AdminForm>;
}

function CampaignDetail({ row, catalog, reload, names }) {
  const { go, view } = usePortalRoute();
  const { ask, feedback, busy } = useAdminAction();
  const active = row.status === "ACTIVE";
  const toggle = active ? "Tạm dừng chiến dịch" : row.status === "PAUSED" ? "Tiếp tục chiến dịch" : "Kích hoạt chiến dịch";
  function change(editAfter) {
    const label = editAfter ? "Tạm dừng để chỉnh sửa" : toggle;
    ask({ title: label + "?", message: row.name + (active ? " sẽ ngừng áp dụng cho giao dịch mới." : " sẽ được áp dụng theo thời gian và giới hạn đã đặt."),
      confirmLabel: label, write: async () => {
        await api(promotions + "/" + row.id + (active ? "/pause" : "/activate"), "POST");
        catalog.reload();
        return { message: active ? "Đã tạm dừng chiến dịch." : "Đã kích hoạt chiến dịch.", reload,
          target: editAfter ? { view: "edit", id: row.id } : null };
      } });
  }
  return <>
    <ChildHeader title="Chi tiết chiến dịch" description={row.name} />
    {view === "edit" && active && <p className="alert" role="alert">Hãy tạm dừng chiến dịch trước khi chỉnh sửa.</p>}
    <section className="portal-card">
      <Details fields={{
        "Mã chiến dịch": row.id, "Mô tả": row.description || "—", "Trạng thái đã lưu": campaignBadge(row.status, true),
        "Hiệu lực": campaignBadge(row.effectiveStatus), "Cách giảm giá": labelFor("discount", row.discountType),
        "Mức giảm": benefit(row), "Bắt đầu áp dụng": formatPortalDate(row.startAt), "Kết thúc áp dụng": formatPortalDate(row.endAt),
        "Mức ưu tiên": formatNumber(row.priority), "Đã dùng trên tổng số lượt": usage(row),
        "Phiên bản": row.version, "Đối tượng áp dụng": names(row),
      }} />
      {["EXPIRED", "EXHAUSTED"].includes(row.effectiveStatus) && <p>Hãy kiểm tra thời hạn và số lượt trước khi áp dụng lại.</p>}
      <div className="admin-actions">
        {editable(row) && <button disabled={busy} onClick={() => go({ view: "edit", id: row.id })}>Chỉnh sửa</button>}
        {active && <button disabled={busy} onClick={() => change(true)}>Tạm dừng để chỉnh sửa</button>}
        {(active || editable(row)) && <button className="primary" disabled={busy} onClick={() => change(false)}>{toggle}</button>}
      </div>
      {feedback}
    </section>
  </>;
}

function VoucherForm({ reload, catalog }) {
  const genresResource = useResource("catalog/genres");
  const genreChoices = [...new Set([
    ...(genresResource.data || []).map(g => g.name).filter(Boolean),
    ...(catalog.data || []).map(row => row.genre).filter(Boolean),
  ])].sort((a, b) => a.localeCompare(b, "vi"));
  async function save(fields) {
    const code = fields.code.trim().toUpperCase();
    if (!code || code.length > 50) throw new Error("Vui lòng nhập mã giảm giá từ 1 đến 50 ký tự.");
    const { startAt, endAt } = dates(fields);
    const saved = await api(vouchers, "POST", {
      code, startDate: startAt, endDate: endAt, active: !!fields.active, visibility: fields.visibility,
      discountType: fields.discountType, discountValue: Number(fields.discountValue), quantity: Number(fields.quantity),
      applicableGenre: fields.applicableGenre.trim() || null, usageLimitPerUser: amount(fields.usageLimitPerUser),
      minOrderValue: Number(fields.minOrderValue), maxDiscountAmount: amount(fields.maxDiscountAmount),
    });
    return { message: "Đã tạo mã giảm giá.", reload, target: { view: "detail", id: saved.id } };
  }
  return <AdminForm title="Tạo mã giảm giá" submit="Tạo mã" save={save}
    description="Sau khi tạo, bạn chỉ có thể bật hoặc tắt mã. Hãy kiểm tra các điều kiện trước khi lưu.">
    <label>Mã giảm giá<input name="code" required maxLength={50} pattern=".*\S.*" /></label>
    <DiscountFields voucher />
    <p className="field-hint">Giá trị tối thiểu chỉ tính trên các sách đủ điều kiện.</p>
    <div className="admin-columns">
      <label>Tổng số lượt sử dụng<input name="quantity" type="number" min="0" max="2147483647" required defaultValue="50" /></label>
      <label>Số lượt tối đa mỗi khách<input name="usageLimitPerUser" type="number" min="1" max="2147483647" placeholder="Không giới hạn" /></label>
    </div>
    <label>Ai được dùng mã?<select name="visibility"><Options domain="visibility" values={visibility} /></select></label>
    <label>Thể loại áp dụng
      <select name="applicableGenre" defaultValue="">
        <option value="">Mọi thể loại</option>
        {genreChoices.map(genre => <option key={genre} value={genre}>{genre}</option>)}
      </select>
    </label>
    <label><input type="checkbox" name="active" defaultChecked />Bật mã giảm giá</label>
  </AdminForm>;
}

function VoucherDetail({ row }) {
  const { go } = usePortalRoute();
  return <>
    <ChildHeader title="Chi tiết mã giảm giá" />
    <section className="portal-card">
      <Details fields={{
        "Mã giảm giá": <CopyValue value={row.code} label="Sao chép mã giảm giá" />,
        "Trạng thái": row.active ? "Đã bật" : "Đã tắt", "Hiệu lực": voucherBadge(row),
        "Cách giảm giá": labelFor("discount", row.discountType), "Mức giảm": benefit(row),
        "Giá trị sách đủ điều kiện tối thiểu": money(row.minOrderValue),
        "Số tiền giảm tối đa": row.maxDiscountAmount == null ? "Không giới hạn" : money(row.maxDiscountAmount),
        "Bắt đầu áp dụng": formatPortalDate(row.startDate), "Kết thúc áp dụng": formatPortalDate(row.endDate),
        "Số lượt còn lại": formatNumber(row.quantity), "Số lượt tối đa mỗi khách": row.usageLimitPerUser ?? "Không giới hạn",
        "Thể loại áp dụng": row.applicableGenre || "Mọi thể loại", "Ai được dùng mã?": labelFor("visibility", row.visibility),
      }} />
      <div className="admin-actions">
        <button onClick={() => go({ view: "edit-status", id: row.id })}>Thay đổi trạng thái mã</button>
        <button className="primary" onClick={() => go({ view: "distribute", id: row.id })}>Cấp mã cho khách hàng</button>
      </div>
    </section>
  </>;
}

function VoucherStatus({ row, reload }) {
  const label = row.active ? "Tắt mã giảm giá" : "Bật mã giảm giá";
  return <AdminForm title="Thay đổi trạng thái mã" submit={label}
    review={() => ({ title: label + "?", message: row.code, confirmLabel: "Xác nhận", danger: row.active })}
    save={async () => {
      await api(vouchers + "/" + row.id + "/active", "PATCH", { active: !row.active });
      return { message: row.active ? "Đã tắt mã giảm giá." : "Đã bật mã giảm giá.", reload, target: { view: "detail", id: row.id } };
    }}>
    <p><strong>{row.code}</strong> · {row.active ? "Đã bật" : "Đã tắt"}</p>
    <p>Thời hạn, số lượt và các điều kiện sử dụng vẫn giữ nguyên.</p>
  </AdminForm>;
}

function Distribute({ row, reload }) {
  const { userId } = usePortalRoute();
  const users = useResource("admin/users", 0, userId);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(null);
  const customers = (users.data || []).filter(user => user.role === "customer" && user.active && matches(query, user.email, user.displayName));
  const recipient = customers.find(user => user.id === selected);
  return <AdminForm title="Cấp mã cho khách hàng" description={row.code} submit="Cấp mã"
    disabled={!recipient || users.loading || !!users.error}
    review={() => ({ title: "Xác nhận cấp mã", message: row.code + " · " + recipient.displayName + " · " + recipient.email, confirmLabel: "Xác nhận cấp mã" })}
    save={async () => {
      await api(vouchers + "/" + row.id + "/distribute", "POST", { owner: recipient.id });
      return { message: "Đã cấp mã cho " + recipient.email + ".", reload, target: { view: "detail", id: row.id } };
    }}>
    <ResourceState resource={users} label="khách hàng" />
    <label>Tìm người nhận theo tên hoặc email<input type="search" value={query} onChange={e => { setQuery(e.target.value); setSelected(null); }} /></label>
    <div className="admin-picker">
      {customers.map(user => <label key={user.id}>
        <input type="radio" name="owner" value={user.id} checked={selected === user.id} onChange={() => setSelected(user.id)} />
        {user.displayName} · {user.email}
      </label>)}
      {!customers.length && !users.loading && <p>Không tìm thấy khách hàng đang hoạt động.</p>}
    </div>
  </AdminForm>;
}

export default function Offers({ catalog }) {
  const { tab, view, userId } = usePortalRoute();
  const campaign = tab === "promotions";
  const resource = useResource(campaign ? promotions : vouchers, 0, userId);
  const list = usePortalList(tab);
  const titles = new Map(catalog.data?.map(book => [String(book.id), book.title]));
  const names = row => (row.targets || []).map(({ targetType, targetValue }) =>
    labelFor("target", targetType) + " · " + (targetType === "BOOK" ? titles.get(String(targetValue)) || "#" + targetValue : targetValue)).join(", ");
  if (view !== "list") return <RecordView resource={resource}>{row => {
    if (campaign) {
      if (!row || (view === "edit" && editable(row))) return <CampaignForm row={row} catalog={catalog} reload={resource.reload} />;
      return <CampaignDetail row={row} catalog={catalog} names={names} reload={resource.reload} />;
    }
    if (!row) return <VoucherForm reload={resource.reload} catalog={catalog} />;
    if (view === "edit-status") return <VoucherStatus row={row} reload={resource.reload} />;
    if (view === "distribute") return <Distribute row={row} reload={resource.reload} />;
    return <VoucherDetail row={row} />;
  }}</RecordView>;

  const { state, scope, audience, discount, from, to } = list.filters;
  const rows = (resource.data || []).filter(row => {
    if (from && toVietnamDateTimeLocal(row.endAt || row.endDate).slice(0, 10) < from) return false;
    if (to && toVietnamDateTimeLocal(row.startAt || row.startDate).slice(0, 10) > to) return false;
    if (campaign) return matches(list.query, row.name, row.id, names(row)) && (!state || state === row.effectiveStatus)
      && (!scope || row.targets?.some(item => item.targetType === scope));
    return matches(list.query, row.code) && (!audience || audience === row.visibility) && (!discount || discount === row.discountType)
      && (!state || state === availabilityOf(row));
  });
  const period = [["from", "Từ ngày", "date"], ["to", "Đến ngày", "date"]];
  const duration = row => <>{formatPortalDate(row.startAt || row.startDate)}<br />đến {formatPortalDate(row.endAt || row.endDate)}</>;
  return campaign ? <AdminList title="Chiến dịch khuyến mãi" create="Tạo chiến dịch" resource={resource} list={list}
    search="Tìm theo tên, mã hoặc đối tượng" rows={rows}
    filters={[["state", "Hiệu lực", "promotion", states], ["scope", "Đối tượng áp dụng", "target", scopes], ...period]}
    columns={{
      "Tên chiến dịch": row => <strong>{row.name}</strong>, "Mức giảm": benefit,
      "Đối tượng áp dụng": row => labelFor("target", row.targets?.[0]?.targetType) + " · " + (row.targets?.length || 0),
      "Thời gian áp dụng": duration, "Hiệu lực": row => campaignBadge(row.effectiveStatus), "Đã dùng / giới hạn": usage,
    }} /> :
    <AdminList title="Mã giảm giá" create="Tạo mã giảm giá" resource={resource} list={list} search="Tìm theo mã giảm giá" rows={rows}
      filters={[["audience", "Ai được dùng mã?", "visibility", visibility], ["state", "Hiệu lực", null, availability],
        ["discount", "Cách giảm giá", "discount", ["PERCENT", "AMOUNT"]], ...period]}
      columns={{
        "Mã giảm giá": row => <strong>{row.code}</strong>, "Mức giảm": benefit, "Thời gian áp dụng": duration,
        "Số lượt còn lại": row => formatNumber(row.quantity), "Hiệu lực": voucherBadge,
      }} />;
}
