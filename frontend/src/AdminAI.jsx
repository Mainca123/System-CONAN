import React, { useState } from "react";
import { api } from "./api";
import { useResource } from "./useResource";
import { PortalPagination, StatusBadge, SubpageHeader, pageRows, usePortalList, usePortalRoute } from "./PortalCommon";
import { formatMetric, formatNumber, formatPortalDate, labelFor } from "./portalLabels";
import { AdminForm, AdminList, ChildHeader, Details, RecordView, ResourceState, matches, useAdminAction } from "./Admin";

const documents = "assistant/documents";
const settingsPath = "assistant/settings";
const editable = doc => doc.id.startsWith("doc-");
const documentType = doc => editable(doc) ? "Có thể chỉnh sửa" : doc.id.startsWith("book-") ? "Từ danh mục sách" : "Chỉ xem";
const typeBadge = doc => <StatusBadge tone={editable(doc) ? "success" : "info"}>{documentType(doc)}</StatusBadge>;

function DocumentForm({ doc, reload }) {
  async function save(fields) {
    const title = fields.title.trim(), body = fields.body.trim(), source = fields.source.trim() || "Nhà sách Conan";
    if (!title || !body) throw new Error("Vui lòng nhập tiêu đề và nội dung tài liệu.");
    const result = await api(doc ? documents + "/" + encodeURIComponent(doc.id) : documents, doc ? "PUT" : "POST", { title, body, source });
    return { message: "Đã lưu tài liệu để trợ lý tra cứu.", reload, target: { view: "detail", id: doc?.id ?? result.id } };
  }
  return <AdminForm title={doc ? "Chỉnh sửa tài liệu" : "Thêm tài liệu"} submit="Lưu tài liệu" save={save}>
    <label>Tiêu đề tài liệu<input name="title" required maxLength={180} defaultValue={doc?.title} /></label>
    <label>Nguồn tài liệu<input name="source" maxLength={240} defaultValue={doc?.source ?? "Nhà sách Conan"} /></label>
    <label>Nội dung tài liệu<textarea name="body" rows={12} required maxLength={12000} defaultValue={doc?.body ?? doc?.content} /></label>
  </AdminForm>;
}

function DocumentDetail({ doc, reload, catalog }) {
  const { go } = usePortalRoute();
  const { busy, feedback, ask } = useAdminAction();
  const book = catalog.data?.find(row => "book-" + row.id === doc.id);
  return <>
    <ChildHeader title="Chi tiết tài liệu" description={doc.title} />
    <section className="portal-card">
      <Details fields={{ "Nguồn tài liệu": doc.source, "Loại tài liệu": typeBadge(doc), "Phiên bản": doc.version }} />
      <h2>Nội dung tài liệu</h2>
      <p className="admin-prose">{doc.body ?? doc.content}</p>
      {editable(doc) && <div className="admin-actions">
        <button className="primary" disabled={busy} onClick={() => go({ view: "edit", id: doc.id })}>Chỉnh sửa</button>
        <button className="danger" disabled={busy} onClick={() => ask({
          title: "Xóa tài liệu?", message: doc.title + " · " + doc.source, danger: true, confirmLabel: "Xóa tài liệu",
          write: async () => {
            await api(documents + "/" + encodeURIComponent(doc.id), "DELETE");
            return { message: "Đã xóa tài liệu.", reload, target: { view: "documents" } };
          },
        })}>Xóa tài liệu</button>
      </div>}
      {book && <button onClick={() => go({ tab: "books", view: "edit", id: book.id })}>Chỉnh sửa trong Bộ truyện và kho</button>}
      {feedback}
    </section>
  </>;
}

function SettingsForm({ initial, reload }) {
  const [provider, setProvider] = useState(initial.provider || "openai");
  async function save(fields) {
    const payload = {
      enabled: !!fields.enabled, provider, temperature: Number(fields.temperature), maxTokens: Number(fields.maxTokens),
      systemNote: fields.systemNote.trim(),
    };
    if (provider === "openai") {
      payload.llmApiUrl = fields.llmApiUrl.trim();
      payload.llmModel = fields.llmModel.trim();
      if (fields.llmApiKey.trim()) payload.llmApiKey = fields.llmApiKey.trim();
    } else if (provider === "ollama") {
      payload.ollamaUrl = fields.ollamaUrl.trim();
      payload.ollamaModel = fields.ollamaModel.trim();
    }
    await api(settingsPath, "PUT", payload);
    return { message: "Đã lưu cài đặt trợ lý AI.", reload, target: { view: "documents" } };
  }
  return <AdminForm title="Cài đặt trợ lý AI" submit="Lưu cài đặt" save={save}>
    <label><input type="checkbox" name="enabled" defaultChecked={initial.enabled ?? initial.ragEnabled} />Bật trợ lý AI</label>
    <label>Chế độ kết nối<select value={provider} onChange={e => setProvider(e.target.value)}>
      <option value="openai">Dịch vụ tương thích OpenAI</option>
      <option value="ollama">Mô hình qua Ollama</option>
      <option value="mock">Chế độ mô phỏng</option>
    </select></label>
    {provider === "openai" && <>
      <label>Địa chỉ kết nối dịch vụ AI<input type="url" name="llmApiUrl" maxLength={500} defaultValue={initial.llmApiUrl ?? initial.apiUrl} /></label>
      <label>Tên mô hình AI<input name="llmModel" maxLength={120} defaultValue={initial.llmModel ?? initial.model} /></label>
      <label>Khóa truy cập dịch vụ AI<input type="password" autoComplete="new-password" name="llmApiKey" maxLength={500} placeholder="Nhập khóa truy cập mới" /></label>
      <p className="field-hint">{initial.hasApiKey ? "Đã có khóa. Bỏ trống để giữ nguyên." : "Chưa có khóa."}</p>
    </>}
    {provider === "ollama" && <>
      <label>Địa chỉ kết nối Ollama<input type="url" name="ollamaUrl" maxLength={500} defaultValue={initial.ollamaUrl} /></label>
      <label>Tên mô hình Ollama<input name="ollamaModel" maxLength={120} defaultValue={initial.ollamaModel} /></label>
    </>}
    <details>
      <summary>Cài đặt nâng cao</summary>
      <label>Mức độ sáng tạo (0–1,5)<input name="temperature" type="number" step="any" min="0" max="1.5" required defaultValue={initial.temperature ?? 0.2} /></label>
      <p className="field-hint">Giá trị thấp giúp câu trả lời ổn định hơn.</p>
      <label>Giới hạn độ dài câu trả lời (64–2.000 đơn vị văn bản)<input name="maxTokens" type="number" min="64" max="2000" required defaultValue={initial.maxTokens ?? 500} /></label>
      <p className="field-hint">Mỗi đơn vị có thể là một từ hoặc một phần của từ.</p>
      <label>Hướng dẫn cách trả lời<textarea name="systemNote" maxLength={2000} defaultValue={initial.systemNote} /></label>
    </details>
    {initial.chromaDocsCount != null && <p>Số tài liệu đã lập chỉ mục · {formatNumber(initial.chromaDocsCount)}</p>}
  </AdminForm>;
}

function Knowledge({ catalog }) {
  const { view, go, userId } = usePortalRoute();
  const list = usePortalList("documents");
  const docs = useResource(view === "settings" ? null : documents, 0, userId);
  const settings = useResource(view === "settings" ? settingsPath : null, 0, userId);
  if (view === "settings") return settings.data ? <SettingsForm initial={settings.data} reload={settings.reload} /> :
    <><ChildHeader title="Cài đặt trợ lý AI" /><ResourceState resource={settings} /></>;
  if (view !== "documents") return <RecordView resource={docs}>{doc =>
    !doc || (view === "edit" && editable(doc)) ? <DocumentForm doc={doc} reload={docs.reload} /> :
      <DocumentDetail doc={doc} reload={docs.reload} catalog={catalog} />
  }</RecordView>;
  return <AdminList title="Tài liệu cho trợ lý AI" create="Thêm tài liệu" resource={docs} list={list}
    secondary={<button onClick={() => go({ view: "settings" })}>Cài đặt trợ lý AI</button>}
    search="Tìm tài liệu" filters={[["type", "Quyền chỉnh sửa", null, ["Có thể chỉnh sửa", "Chỉ xem"]]]}
    rows={(docs.data || []).filter(doc => matches(list.query, doc.title, doc.source, doc.body ?? doc.content)
      && (!list.filters.type || editable(doc) === (list.filters.type === "Có thể chỉnh sửa")))
      .sort((a, b) => a.title.localeCompare(b.title, "vi") || a.id.localeCompare(b.id))}
    columns={{ "Tiêu đề": doc => doc.title, "Nguồn tài liệu": doc => doc.source, "Loại tài liệu": typeBadge, "Phiên bản": doc => doc.version ?? "—" }} />;
}

const starters = ["Tổng quan kinh doanh", "Doanh thu hôm nay", "Số đơn theo trạng thái", "Phiên bản sắp hết hàng",
  "Yêu cầu trả hàng đang chờ", "Khuyến mãi đang áp dụng"];

function Answer({ result }) {
  const [page, setPage] = useState(1);
  const { answer, question, metrics, intent, refused, time } = result;
  const pager = pageRows(Object.entries(metrics || {}), page, 10);
  const topic = refused ? "Ngoài phạm vi tra cứu" : intent === "GENERAL" && metrics?.unreconciledPayments != null
    ? "Đối soát thanh toán" : labelFor("intent", intent);
  return <section className="portal-card admin-answer" aria-live="polite">
    <h2>{question}</h2>
    <StatusBadge tone={refused ? "warning" : "info"}>{topic}</StatusBadge> <small>{formatPortalDate(time)}</small>
    <p className="admin-prose">{answer}</p>
    {refused && <p>Hãy chọn một câu hỏi gợi ý ở trên để xem số liệu hiện có.</p>}
    {!refused && pager.total > 0 && <details>
      <summary>Xem bảng số liệu ({pager.total})</summary>
      <table className="portal-table">
        <caption className="admin-caption">Số liệu kinh doanh</caption>
        <thead><tr><th scope="col">Chỉ số</th><th scope="col">Giá trị</th></tr></thead>
        <tbody>{pager.rows.map(([key, value]) => <tr key={key}>
          <td>{labelFor("metric", key)}</td><td>{formatMetric(key, value)}</td>
        </tr>)}</tbody>
      </table>
      {pager.pageCount > 1 && <PortalPagination {...pager} onPageChange={setPage} />}
    </details>}
  </section>;
}

function Business() {
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  async function ask(value) {
    const text = value.trim();
    if (!text || busy) return;
    setQuestion(text);
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const response = await api("admin/assistant/ask", "POST", { question: text });
      setResult({ ...response, question: text, time: new Date() });
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }
  return <>
    <SubpageHeader title="Tra cứu kinh doanh" description="Chỉ xem số liệu, không thay đổi dữ liệu" />
    <form className="portal-card" onSubmit={e => { e.preventDefault(); ask(question); }}>
      <fieldset disabled={busy}>
        <div className="admin-actions">{starters.map(text => <button key={text} type="button" onClick={() => ask(text)}>{text}</button>)}</div>
        <label>Câu hỏi về hoạt động kinh doanh<textarea maxLength={600} required value={question} onChange={e => setQuestion(e.target.value)} /></label>
        <div className="admin-actions">
          <button className="primary" disabled={!question.trim()}>{busy ? "Đang tra cứu…" : error ? "Thử lại" : "Tra cứu"}</button>
          <small>{question.length}/600 ký tự</small>
        </div>
      </fieldset>
      {error && <p role="alert" className="alert">{error}</p>}
    </form>
    {result && <Answer result={result} />}
  </>;
}

export default function Assistant(props) {
  return usePortalRoute().tab === "ai" ? <Knowledge {...props} /> : <Business />;
}
