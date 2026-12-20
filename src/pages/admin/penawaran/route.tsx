import { useEffect, useMemo, useState } from 'react';
import {
  FilePlus2,
  Files,
  History,
  Plus,
  Trash2,
} from 'lucide-react';
import type { Route } from './+types/route';
import { AdminLayout } from '@/components/layout/admin-layout';
import { useToast } from '@/components/feedback/toast';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { CurrencyInput } from '@/components/ui/currency-input';
import { DateInput } from '@/components/ui/date-input';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import {
  adminNoIndexHeaders,
  adminNoIndexMeta,
  requireAdminLoader,
} from '@/lib/keamanan/admin-route-guard';
import { cn } from '@/lib/utilitas/cn';
import { formatTanggalSingkatWib } from '@/lib/utilitas/tanggal';
import type { BlueprintDivisiId } from '@/types/blueprint';
import { DokumenSettingsPage } from './components/dokumen-settings-page';
import {
  DokumenPrintMenu,
  DokumenSettingsButton,
} from './components/header-action-menus';
import { RetinaPdfPreview } from './components/retina-pdf-preview';
import {
  createDefaultDocumentSettings,
  loadDocumentSettings,
  normalizeDocumentSettings,
  saveDocumentSettings,
  type DocumentGlobalSettings,
} from './lib/document-settings';
import {
  deleteDocumentDraft,
  duplicateDocumentDraft,
  loadSavedDocumentDrafts,
} from './lib/draft-storage';
import {
  generateStructuredPdfBytes,
  loadGmgLogoPngDataUrl,
} from './lib/pdf-generator';
import {
  ALL_DOCUMENT_TEMPLATES,
  DOCUMENT_TEMPLATE_CATEGORIES,
  buildDocumentMarkdown,
  buildStructuredDocument,
  createDefaultFormState,
  formatRupiah,
  generateNomorDokumen,
  getDocumentTemplateById,
  switchFormTemplate,
  type DocumentFormState,
  type DocumentLineItem,
  type DocumentTemplateCategory,
  type DocumentTemplateId,
  type SavedDocumentDraft,
} from './templates';

export function meta() {
  return adminNoIndexMeta('Dokumen — Proposal, Surat & Berita Acara');
}

export function headers() {
  return adminNoIndexHeaders();
}

export async function loader({ request }: Route.LoaderArgs) {
  const session = requireAdminLoader(request, 'pricing:submit');
  return {
    user: session.user,
  };
}

function makeLineItemId(): string {
  return `item_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function sanitizeFilename(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64) || 'dokumen-gmg'
  );
}

export default function AdminDokumenPage({
  loaderData,
}: Route.ComponentProps) {
  const { user } = loaderData;
  const { pushFeedback } = useToast();

  // Default langsung masuk ke halaman Buat Dokumen (tanpa tab)
  const [viewMode, setViewMode] = useState<'buat' | 'draf' | 'pengaturan'>('buat');
  const [mobilePane, setMobilePane] = useState<'form' | 'preview'>('form');
  const [searchText, setSearchText] = useState('');

  // Pengaturan umum dokumen (kop, format nomor, margin, font, PPN, footer)
  const [docSettings, setDocSettings] = useState<DocumentGlobalSettings>(() =>
    createDefaultDocumentSettings(),
  );

  // Studio Pembuatan Proposal, Surat, Komersial & Berita Acara
  const [docForm, setDocForm] = useState<DocumentFormState>(() =>
    createDefaultFormState('proposal_penawaran'),
  );
  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<SavedDocumentDraft[]>([]);

  // Real PDF bytes state (shared 1:1 between Retina preview, Download PDF, and Print PDF)
  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(null);
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [pdfPageCount, setPdfPageCount] = useState<number>(1);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState<boolean>(false);

  useEffect(() => {
    const loaded = loadDocumentSettings();
    setDocSettings(loaded);
    setDocForm(createDefaultFormState('proposal_penawaran', undefined, loaded));
    setDrafts(loadSavedDocumentDrafts());
    void loadGmgLogoPngDataUrl().then((url) => {
      if (url) setLogoDataUrl(url);
    });
  }, []);

  const activeTemplate = useMemo(
    () => getDocumentTemplateById(docForm.templateId),
    [docForm.templateId],
  );

  const categoryLabelById = useMemo(() => {
    const map = new Map<DocumentTemplateCategory, string>();
    for (const cat of DOCUMENT_TEMPLATE_CATEGORIES) {
      map.set(cat.id, cat.label);
    }
    return map;
  }, []);

  const filteredTemplatesForSearch = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return ALL_DOCUMENT_TEMPLATES;
    const matches = ALL_DOCUMENT_TEMPLATES.filter((tpl) => {
      const catLabel = categoryLabelById.get(tpl.category)?.toLowerCase() ?? '';
      return (
        tpl.label.toLowerCase().includes(q) ||
        tpl.shortCode.toLowerCase().includes(q) ||
        tpl.description.toLowerCase().includes(q) ||
        catLabel.includes(q)
      );
    });
    return matches.length > 0 ? matches : ALL_DOCUMENT_TEMPLATES;
  }, [searchText, categoryLabelById]);

  const nomorFormatOpts = useMemo(
    () => ({
      orgPrefix: docSettings.nomorOrgPrefix,
      pattern: docSettings.nomorPattern,
      padDigits: docSettings.nomorPadDigits,
    }),
    [
      docSettings.nomorOrgPrefix,
      docSettings.nomorPattern,
      docSettings.nomorPadDigits,
    ],
  );

  const structuredDoc = useMemo(
    () => buildStructuredDocument(docForm, docSettings),
    [docForm, docSettings],
  );

  // Debounced real binary PDF generation so typing stays smooth & Retina preview stays 1:1 with output PDF
  useEffect(() => {
    setIsGeneratingPdf(true);
    const delay = pdfBytes === null ? 0 : 160;
    const timer = window.setTimeout(() => {
      try {
        const result = generateStructuredPdfBytes(structuredDoc, { logoDataUrl });
        setPdfBytes(result.bytes);
        setPdfPageCount(result.pageCount);
      } catch {
        pushFeedback({
          ok: false,
          message: 'Gagal menyusun PDF. Periksa kembali isian dokumen.',
        });
      } finally {
        setIsGeneratingPdf(false);
      }
    }, delay);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [structuredDoc, logoDataUrl]);

  function ensureFreshPdfBytes(): Uint8Array {
    if (pdfBytes && !isGeneratingPdf) return pdfBytes;
    const result = generateStructuredPdfBytes(structuredDoc, { logoDataUrl });
    setPdfBytes(result.bytes);
    setPdfPageCount(result.pageCount);
    return result.bytes;
  }

  function updateField<K extends keyof DocumentFormState>(
    key: K,
    value: DocumentFormState[K],
  ) {
    setDocForm((prev) => ({ ...prev, [key]: value }));
  }

  function handleUpdateSettings(patch: Partial<DocumentGlobalSettings>) {
    setDocSettings((prev) => {
      const next = normalizeDocumentSettings({ ...prev, ...patch });
      saveDocumentSettings(next);
      return next;
    });
  }

  function handleUpdateKopDivisi(
    divisi: BlueprintDivisiId,
    patch: Partial<DocumentGlobalSettings['kopByDivisi'][BlueprintDivisiId]>,
  ) {
    setDocSettings((prev) => {
      const next = normalizeDocumentSettings({
        ...prev,
        kopByDivisi: {
          ...prev.kopByDivisi,
          [divisi]: {
            ...prev.kopByDivisi[divisi],
            ...patch,
          },
        },
      });
      saveDocumentSettings(next);
      return next;
    });
  }

  function handleResetGlobalSettings() {
    const defaults = createDefaultDocumentSettings();
    saveDocumentSettings(defaults);
    setDocSettings(defaults);
    setDocForm((prev) => ({
      ...prev,
      divisi: defaults.defaultDivisi,
      autoNomor: defaults.autoNomorDefault,
      tempat: defaults.defaultTempat,
      penandatanganNama: defaults.defaultPenandatanganNama,
      penandatanganJabatan: defaults.defaultPenandatanganJabatan,
    }));
    pushFeedback({
      ok: true,
      message: 'Pengaturan umum dokumen dikembalikan ke setelan bawaan GMG.',
    });
  }

  function handleToggleAutoNomor(nextChecked: boolean) {
    setDocForm((prev) => ({
      ...prev,
      autoNomor: nextChecked,
      nomorDokumen: nextChecked
        ? generateNomorDokumen(
            activeTemplate.nomorPrefix,
            prev.tanggalIso,
            prev.sequenceNumber,
            nomorFormatOpts,
          )
        : prev.nomorDokumen,
    }));
  }

  function handleSelectTemplate(templateId: DocumentTemplateId) {
    setDocForm((prev) => switchFormTemplate(prev, templateId, docSettings));
    setActiveDraftId(null);
  }

  function handleUpdateItem(
    id: string,
    patch: Partial<DocumentLineItem>,
  ) {
    setDocForm((prev) => ({
      ...prev,
      items: prev.items.map((item) =>
        item.id === id ? { ...item, ...patch } : item,
      ),
    }));
  }

  function handleAddItem() {
    setDocForm((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          id: makeLineItemId(),
          uraian: '',
          qty: 1,
          satuan: 'unit',
          hargaSatuanRp: 0,
        },
      ],
    }));
  }

  function handleRemoveItem(id: string) {
    setDocForm((prev) => ({
      ...prev,
      items:
        prev.items.length > 1
          ? prev.items.filter((item) => item.id !== id)
          : prev.items,
    }));
  }

  function handleResetDocument() {
    setDocForm(createDefaultFormState(docForm.templateId, undefined, docSettings));
    setActiveDraftId(null);
    pushFeedback({
      ok: true,
      message: `Formulir ${activeTemplate.label} dikembalikan ke template awal.`,
    });
  }

  function handleDownloadPdf() {
    try {
      const bytes = ensureFreshPdfBytes();
      const blob = new Blob([bytes.slice()], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${sanitizeFilename(structuredDoc.nomorDokumen)}-${activeTemplate.shortCode.toLowerCase()}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
      pushFeedback({
        ok: true,
        message: 'Berkas PDF A4 berhasil diunduh sesuai pratinjau Retina.',
      });
    } catch {
      pushFeedback({
        ok: false,
        message: 'Gagal mengunduh berkas PDF.',
      });
    }
  }

  function handlePrintPdf() {
    try {
      const bytes = ensureFreshPdfBytes();
      const blob = new Blob([bytes.slice()], { type: 'application/pdf' });
      const blobUrl = URL.createObjectURL(blob);

      const iframe = document.createElement('iframe');
      iframe.setAttribute('aria-hidden', 'true');
      iframe.className = 'pointer-events-none fixed -left-[9999px] top-0 h-0 w-0 border-0';
      iframe.src = blobUrl;

      let printed = false;
      iframe.onload = () => {
        if (printed) return;
        printed = true;
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
        } catch {
          handleDownloadPdf();
        } finally {
          window.setTimeout(() => {
            iframe.remove();
            URL.revokeObjectURL(blobUrl);
          }, 60_000);
        }
      };

      document.body.appendChild(iframe);
    } catch {
      pushFeedback({
        ok: false,
        message: 'Dialog cetak tidak tersedia. Silakan gunakan Unduh PDF.',
      });
    }
  }

  function handleDownloadMarkdown() {
    const text = buildDocumentMarkdown(structuredDoc);
    const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${sanitizeFilename(structuredDoc.nomorDokumen)}-${activeTemplate.id}.md`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    pushFeedback({
      ok: true,
      message: 'Berkas draf Markdown (.md) berhasil diunduh.',
    });
  }

  function handleLoadDraft(draft: SavedDocumentDraft) {
    setDocForm({
      ...draft.state,
      items: draft.state.items.map((item) => ({ ...item })),
    });
    setActiveDraftId(draft.id);
    setViewMode('buat');
    pushFeedback({
      ok: true,
      message: `Draf "${draft.label}" dimuat ke editor dokumen.`,
    });
  }

  function handleDuplicateDraft(id: string) {
    setDrafts(duplicateDocumentDraft(id));
    pushFeedback({
      ok: true,
      mediaKind: 'create',
      message: 'Draf dokumen berhasil diduplikasi.',
    });
  }

  function handleDeleteDraft(id: string) {
    setDrafts(deleteDocumentDraft(id));
    if (activeDraftId === id) setActiveDraftId(null);
    pushFeedback({
      ok: true,
      mediaKind: 'delete',
      message: 'Draf dokumen dihapus dari penyimpanan lokal.',
    });
  }

  const filteredDrafts = drafts.filter((draft) => {
    const q = searchText.trim().toLowerCase();
    if (!q) return true;
    const tpl = getDocumentTemplateById(draft.templateId);
    return (
      draft.label.toLowerCase().includes(q) ||
      draft.state.nomorDokumen.toLowerCase().includes(q) ||
      tpl.label.toLowerCase().includes(q)
    );
  });

  const showItemEditor =
    Boolean(activeTemplate.fields.pricingToggle) ||
    activeTemplate.id === 'delivery_order' ||
    activeTemplate.id === 'bast';

  return (
    <AdminLayout
      user={user}
      title={
        viewMode === 'draf'
          ? 'Draf Dokumen'
          : viewMode === 'pengaturan'
            ? 'Pengaturan Dokumen'
            : 'Dokumen'
      }
      subtitle={
        viewMode === 'draf'
          ? `${drafts.length} draf tersimpan di browser ini`
          : activeTemplate.label
      }
      onBack={viewMode !== 'buat' ? () => setViewMode('buat') : undefined}
      backLabel={viewMode !== 'buat' ? 'Kembali ke Buat Dokumen' : undefined}
      flushContent
      headerSearch={
        viewMode === 'pengaturan'
          ? undefined
          : {
              value: searchText,
              onChange: setSearchText,
              placeholder:
                viewMode === 'draf'
                  ? 'Cari draf dokumen, nomor, atau jenis template...'
                  : 'Cari jenis template proposal, surat, atau berita acara...',
            }
      }
      actions={
        viewMode === 'buat' ? (
          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              onClick={() => {
                setSearchText('');
                setViewMode('draf');
              }}
              aria-label={`Buka riwayat dan draf dokumen (${drafts.length})`}
              title={`Riwayat & Draf (${drafts.length})`}
              data-testid="dokumen-header-history-btn"
              className="relative inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[var(--warna-teks-sekunder)] transition-colors hover:bg-[var(--warna-permukaan-sekunder)] hover:text-[var(--warna-aksen-emas)] sm:h-9 sm:w-9 cursor-pointer"
            >
              <History className="h-4 w-4 shrink-0" aria-hidden="true" />
              {drafts.length > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-[var(--warna-aksen-emas)]"
                />
              )}
            </button>
            <DokumenSettingsButton
              onClick={() => {
                setSearchText('');
                setViewMode('pengaturan');
              }}
            />
            <DokumenPrintMenu
              onPrint={handlePrintPdf}
              onDownloadPdf={handleDownloadPdf}
              onDownloadMarkdown={handleDownloadMarkdown}
            />
          </div>
        ) : viewMode === 'draf' ? (
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => {
              setDocForm(createDefaultFormState('proposal_penawaran', undefined, docSettings));
              setActiveDraftId(null);
              setSearchText('');
              setViewMode('buat');
            }}
          >
            <FilePlus2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Buat Baru</span>
          </Button>
        ) : undefined
      }
    >
      <div className="flex h-full min-h-0 flex-col overflow-hidden">
        {/* === DEFAULT VIEW: SPLIT 2 KOLOM (KIRI: FORM | KANAN: RETINA PDF PREVIEW) === */}
        {viewMode === 'buat' && (
          <>
            {/* Mobile / Tablet Pane Toggle */}
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--warna-border)] bg-[var(--warna-permukaan)] px-3 py-2 lg:hidden">
              <span className="truncate text-xs font-medium text-[var(--warna-teks-sekunder)]">
                {activeTemplate.shortCode} · {activeTemplate.label}
              </span>
              <div className="flex shrink-0 items-center gap-1 rounded-md border border-[var(--warna-border)] bg-[var(--warna-latar)] p-0.5">
                <button
                  type="button"
                  onClick={() => setMobilePane('form')}
                  className={cn(
                    'rounded px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer',
                    mobilePane === 'form'
                      ? 'bg-[var(--warna-permukaan-sekunder)] text-[var(--warna-aksen-emas)]'
                      : 'text-[var(--warna-teks-sekunder)]',
                  )}
                >
                  Form
                </button>
                <button
                  type="button"
                  onClick={() => setMobilePane('preview')}
                  className={cn(
                    'rounded px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer',
                    mobilePane === 'preview'
                      ? 'bg-[var(--warna-permukaan-sekunder)] text-[var(--warna-aksen-emas)]'
                      : 'text-[var(--warna-teks-sekunder)]',
                  )}
                >
                  PDF
                </button>
              </div>
            </div>

            <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden lg:grid-cols-12">
              {/* PANEL KIRI: FORM DOKUMEN */}
              <div
                data-testid="dokumen-split-form"
                className={cn(
                  'gmg-layout-scroll min-h-0 overflow-y-auto border-[var(--warna-border)] bg-[var(--warna-permukaan)] lg:col-span-5 lg:block lg:border-r',
                  mobilePane === 'form' ? 'block' : 'hidden',
                )}
              >
                <div className="space-y-4 p-4 sm:p-5">
                  {/* Jenis Template Dokumen (semua opsi langsung tanpa kartu kategori) */}
                  <Select
                    label="Jenis Template Dokumen"
                    name="templateId"
                    size="sm"
                    value={docForm.templateId}
                    onChange={(e) =>
                      handleSelectTemplate(e.target.value as DocumentTemplateId)
                    }
                    options={filteredTemplatesForSearch.map((tpl) => ({
                      value: tpl.id,
                      label: `${tpl.shortCode} — ${tpl.label}`,
                    }))}
                  />

                  {/* Isian Utama */}
                  <div className="space-y-3.5 border-t border-[var(--warna-border)] pt-4 pb-6">
                    <Select
                      label="Divisi pada Kop Surat"
                      name="docDivisi"
                      size="sm"
                      value={docForm.divisi}
                      onChange={(e) =>
                        updateField('divisi', e.target.value as BlueprintDivisiId)
                      }
                      options={[
                        { value: 'gmg_technology', label: 'GMG Technology (IT & Software)' },
                        { value: 'ruangkarya', label: 'RuangKarya by GMG (Interior & Print)' },
                      ]}
                    />

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div className="sm:col-span-2">
                        <Input
                          label="Nomor Dokumen"
                          name="docNomor"
                          value={
                            docForm.autoNomor
                              ? generateNomorDokumen(
                                  activeTemplate.nomorPrefix,
                                  docForm.tanggalIso,
                                  docForm.sequenceNumber,
                                  nomorFormatOpts,
                                )
                              : docForm.nomorDokumen
                          }
                          disabled={docForm.autoNomor}
                          onChange={(e) => updateField('nomorDokumen', e.target.value)}
                          placeholder="GMG/PROP/XII/2026/001"
                        />
                      </div>
                      <Input
                        label="No. Urut"
                        name="docSeq"
                        type="number"
                        min={1}
                        max={9999}
                        value={String(docForm.sequenceNumber)}
                        onChange={(e) => {
                          const seq = Math.max(1, Number(e.target.value) || 1);
                          setDocForm((prev) => ({
                            ...prev,
                            sequenceNumber: seq,
                            nomorDokumen: prev.autoNomor
                              ? generateNomorDokumen(
                                  activeTemplate.nomorPrefix,
                                  prev.tanggalIso,
                                  seq,
                                  nomorFormatOpts,
                                )
                              : prev.nomorDokumen,
                          }));
                        }}
                      />
                    </div>

                    <Checkbox
                      label="Penomoran otomatis (format bulan Romawi)"
                      checked={docForm.autoNomor}
                      onChange={(e) => handleToggleAutoNomor(e.target.checked)}
                    />

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <DateInput
                        label="Tanggal Dokumen"
                        size="sm"
                        value={docForm.tanggalIso}
                        onValueChange={(iso) => updateField('tanggalIso', iso)}
                      />
                      <Input
                        label="Kota Penerbitan"
                        name="docTempat"
                        value={docForm.tempat}
                        onChange={(e) => updateField('tempat', e.target.value)}
                        placeholder="Jakarta"
                      />
                    </div>

                    {activeTemplate.fields.lampiran && (
                      <Input
                        label="Lampiran"
                        name="docLampiran"
                        value={docForm.lampiran}
                        onChange={(e) => updateField('lampiran', e.target.value)}
                        placeholder="1 (satu) berkas"
                      />
                    )}

                    {activeTemplate.fields.referensiDokumen && (
                      <Input
                        label="Referensi (No. PO / QT / Kontrak)"
                        name="docRef"
                        value={docForm.referensiDokumen}
                        onChange={(e) =>
                          updateField('referensiDokumen', e.target.value)
                        }
                        placeholder="Contoh: PO/2026/012"
                      />
                    )}

                    {activeTemplate.id !== 'surat_pernyataan' && (
                      <>
                        <Input
                          label={
                            activeTemplate.labels?.klienTujuan ??
                            'Nama Perusahaan / Instansi Tujuan'
                          }
                          name="docKlien"
                          value={docForm.klienTujuan}
                          onChange={(e) =>
                            updateField('klienTujuan', e.target.value)
                          }
                          placeholder="PT Klien Sejahtera"
                        />
                        <Input
                          label="Up. / Jabatan Penerima (Opsional)"
                          name="docUp"
                          value={docForm.upNama}
                          onChange={(e) => updateField('upNama', e.target.value)}
                          placeholder="Bpk/Ibu Manajer Pengadaan"
                        />
                        <Textarea
                          label="Alamat Tujuan (Opsional)"
                          name="docAlamat"
                          rows={2}
                          value={docForm.alamatTujuan}
                          onChange={(e) =>
                            updateField('alamatTujuan', e.target.value)
                          }
                        />
                      </>
                    )}

                    <Input
                      label={
                        activeTemplate.labels?.judulProyek ??
                        'Perihal / Judul Proyek'
                      }
                      name="docProyek"
                      value={docForm.judulProyek}
                      onChange={(e) => updateField('judulProyek', e.target.value)}
                    />

                    {activeTemplate.fields.pelaksana && (
                      <Textarea
                        label={
                          activeTemplate.id === 'surat_kuasa'
                            ? 'Identitas Penerima Kuasa'
                            : activeTemplate.id === 'delivery_order'
                              ? 'Kurir / No. Kendaraan'
                              : 'Daftar Personil yang Ditugaskan'
                        }
                        name="docPelaksana"
                        rows={3}
                        value={docForm.pelaksana}
                        onChange={(e) => updateField('pelaksana', e.target.value)}
                      />
                    )}

                    <Textarea
                      label={activeTemplate.labels?.isiUtama ?? 'Isi Utama Dokumen'}
                      name="docIsiUtama"
                      rows={4}
                      value={docForm.isiUtama}
                      onChange={(e) => updateField('isiUtama', e.target.value)}
                    />

                    {activeTemplate.fields.ruangLingkup && (
                      <Textarea
                        label={
                          activeTemplate.labels?.ruangLingkup ??
                          'Poin-Poin Ruang Lingkup (1 baris = 1 poin)'
                        }
                        name="docRuangLingkup"
                        rows={4}
                        value={docForm.ruangLingkup}
                        onChange={(e) =>
                          updateField('ruangLingkup', e.target.value)
                        }
                      />
                    )}

                    {activeTemplate.fields.timeline && (
                      <Textarea
                        label="Jadwal / Timeline Pelaksanaan"
                        name="docTimeline"
                        rows={3}
                        value={docForm.timeline}
                        onChange={(e) => updateField('timeline', e.target.value)}
                      />
                    )}

                    {showItemEditor && (
                      <div className="space-y-2.5 rounded-md border border-[var(--warna-border)] bg-[var(--warna-latar)] p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs font-semibold text-[var(--warna-teks-utama)]">
                            Daftar Barang / Pekerjaan
                          </p>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={handleAddItem}
                          >
                            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                            Tambah
                          </Button>
                        </div>

                        <div className="flex flex-wrap gap-x-5 gap-y-2">
                          {activeTemplate.fields.pricingToggle && (
                            <Checkbox
                              label="Sertakan harga"
                              checked={docForm.sertakanHarga}
                              onChange={(e) =>
                                updateField('sertakanHarga', e.target.checked)
                              }
                            />
                          )}
                          {activeTemplate.fields.ppnToggle &&
                            docForm.sertakanHarga && (
                              <Checkbox
                                label={`PPN ${docSettings.defaultPpnPersen}% (PKP)`}
                                checked={docForm.sertakanPpn}
                                onChange={(e) =>
                                  updateField('sertakanPpn', e.target.checked)
                                }
                              />
                            )}
                        </div>

                        <div className="space-y-2.5 pt-1">
                          {docForm.items.map((item, idx) => (
                            <div
                              key={item.id}
                              className="space-y-2 rounded border border-[var(--warna-border)] bg-[var(--warna-permukaan)] p-2.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-semibold text-[var(--warna-teks-muted)]">
                                  Item #{idx + 1}
                                </span>
                                {docForm.items.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveItem(item.id)}
                                    aria-label={`Hapus item ${idx + 1}`}
                                    className="inline-flex h-7 w-7 items-center justify-center rounded text-[var(--warna-teks-muted)] hover:text-[var(--warna-error)] cursor-pointer"
                                  >
                                    <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                                  </button>
                                )}
                              </div>
                              <Input
                                label="Uraian"
                                value={item.uraian}
                                onChange={(e) =>
                                  handleUpdateItem(item.id, {
                                    uraian: e.target.value,
                                  })
                                }
                                placeholder="Nama barang / jasa / pekerjaan"
                              />
                              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                                <Input
                                  label="Qty"
                                  type="number"
                                  min={0}
                                  value={String(item.qty)}
                                  onChange={(e) =>
                                    handleUpdateItem(item.id, {
                                      qty: Math.max(0, Number(e.target.value) || 0),
                                    })
                                  }
                                />
                                <Input
                                  label="Satuan"
                                  value={item.satuan}
                                  onChange={(e) =>
                                    handleUpdateItem(item.id, {
                                      satuan: e.target.value,
                                    })
                                  }
                                  placeholder="unit"
                                />
                                {docForm.sertakanHarga &&
                                  activeTemplate.id !== 'delivery_order' && (
                                    <div className="col-span-2 sm:col-span-1">
                                      <CurrencyInput
                                        label="Harga (Rp)"
                                        min={0}
                                        value={String(item.hargaSatuanRp)}
                                        onValueChange={(raw) =>
                                          handleUpdateItem(item.id, {
                                            hargaSatuanRp: Math.max(
                                              0,
                                              Number(raw) || 0,
                                            ),
                                          })
                                        }
                                      />
                                    </div>
                                  )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {activeTemplate.fields.syaratKetentuan && (
                      <Textarea
                        label="Syarat & Ketentuan (1 baris = 1 poin)"
                        name="docSyarat"
                        rows={3}
                        value={docForm.syaratKetentuan}
                        onChange={(e) =>
                          updateField('syaratKetentuan', e.target.value)
                        }
                      />
                    )}

                    {activeTemplate.fields.tembusan && (
                      <Textarea
                        label="Tembusan (1 baris = 1 tujuan)"
                        name="docTembusan"
                        rows={2}
                        value={docForm.tembusan}
                        onChange={(e) => updateField('tembusan', e.target.value)}
                      />
                    )}

                    <div className="space-y-2.5 border-t border-[var(--warna-border)] pt-3">
                      <p className="text-xs font-semibold text-[var(--warna-teks-utama)]">
                        Penandatangan
                      </p>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <Input
                          label="Nama (PT GMG)"
                          value={docForm.penandatanganNama}
                          onChange={(e) =>
                            updateField('penandatanganNama', e.target.value)
                          }
                        />
                        <Input
                          label="Jabatan (PT GMG)"
                          value={docForm.penandatanganJabatan}
                          onChange={(e) =>
                            updateField('penandatanganJabatan', e.target.value)
                          }
                        />
                      </div>
                      {activeTemplate.fields.pihakKedua && (
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <Input
                            label="Nama Pihak Kedua"
                            value={docForm.pihakKeduaNama}
                            onChange={(e) =>
                              updateField('pihakKeduaNama', e.target.value)
                            }
                            placeholder="Opsional"
                          />
                          <Input
                            label="Jabatan Pihak Kedua"
                            value={docForm.pihakKeduaJabatan}
                            onChange={(e) =>
                              updateField('pihakKeduaJabatan', e.target.value)
                            }
                            placeholder="Opsional"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* PANEL KANAN: PRATINJAU PDF RETINA 1:1 (ZOOM FLOATING KANAN BAWAH) */}
              <div
                data-testid="dokumen-split-preview"
                className={cn(
                  'min-h-0 overflow-hidden lg:col-span-7 lg:block',
                  mobilePane === 'preview' ? 'block' : 'hidden',
                )}
              >
                <RetinaPdfPreview
                  pdfBytes={pdfBytes}
                  pageCount={pdfPageCount}
                  isGenerating={isGeneratingPdf}
                />
              </div>
            </div>
          </>
        )}

        {/* === VIEW PENGATURAN DOKUMEN FULL HALAMAN === */}
        {viewMode === 'pengaturan' && (
          <DokumenSettingsPage
            settings={docSettings}
            docForm={docForm}
            activeTemplate={activeTemplate}
            draftCount={drafts.length}
            onUpdateSettings={handleUpdateSettings}
            onUpdateKopDivisi={handleUpdateKopDivisi}
            onChangeDivisi={(divisi) => updateField('divisi', divisi)}
            onToggleAutoNomor={handleToggleAutoNomor}
            onChangeSequenceNumber={(seq) => {
              setDocForm((prev) => ({
                ...prev,
                sequenceNumber: seq,
                nomorDokumen: prev.autoNomor
                  ? generateNomorDokumen(
                      activeTemplate.nomorPrefix,
                      prev.tanggalIso,
                      seq,
                      nomorFormatOpts,
                    )
                  : prev.nomorDokumen,
              }));
            }}
            onChangeTempat={(tempat) => updateField('tempat', tempat)}
            onToggleHarga={(checked) => updateField('sertakanHarga', checked)}
            onTogglePpn={(checked) => updateField('sertakanPpn', checked)}
            onChangePenandatanganNama={(nama) =>
              updateField('penandatanganNama', nama)
            }
            onChangePenandatanganJabatan={(jabatan) =>
              updateField('penandatanganJabatan', jabatan)
            }
            onOpenDrafts={() => {
              setSearchText('');
              setViewMode('draf');
            }}
            onResetTemplate={handleResetDocument}
            onResetSettings={handleResetGlobalSettings}
          />
        )}

        {/* === VIEW DRAF TERSIMPAN (DIBUKA DARI ICON HISTORY DI HEADER) === */}
        {viewMode === 'draf' && (
          <div className="gmg-layout-scroll min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
            <Card className="p-5 space-y-4">
              {filteredDrafts.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
                  <History
                    className="h-8 w-8 text-[var(--warna-teks-muted)]"
                    aria-hidden="true"
                  />
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-[var(--warna-teks-utama)]">
                      {drafts.length === 0
                        ? 'Belum ada draf tersimpan'
                        : 'Tidak ada draf yang cocok'}
                    </p>
                    <p className="text-xs text-[var(--warna-teks-muted)]">
                      {drafts.length === 0
                        ? 'Simpan proposal, surat, atau berita acara dari halaman Buat Dokumen untuk melanjutkannya di sini.'
                        : 'Coba ubah kata kunci pencarian Anda.'}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {filteredDrafts.map((draft) => {
                    const tpl = getDocumentTemplateById(draft.templateId);
                    const preview = buildStructuredDocument(draft.state);
                    return (
                      <div
                        key={draft.id}
                        className="flex flex-col justify-between gap-3 rounded-md border border-[var(--warna-border)] bg-[var(--warna-latar)] p-4"
                      >
                        <div className="space-y-1">
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--warna-aksen-emas)]">
                            {tpl.shortCode} · {tpl.label}
                          </p>
                          <h3 className="text-sm font-semibold text-[var(--warna-teks-utama)]">
                            {draft.label}
                          </h3>
                          <p className="tabular-nums text-[11px] text-[var(--warna-teks-muted)]">
                            No: {preview.nomorDokumen} · Diperbarui{' '}
                            {formatTanggalSingkatWib(draft.updatedAtIso)}
                          </p>
                          {preview.showPricesInTable && preview.totalRp > 0 && (
                            <p className="tabular-nums text-xs font-semibold text-[var(--warna-teks-utama)]">
                              Total: {formatRupiah(preview.totalRp)}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            onClick={() => handleLoadDraft(draft)}
                          >
                            Buka
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleDuplicateDraft(draft.id)}
                          >
                            <Files className="h-3.5 w-3.5" aria-hidden="true" />
                            Duplikat
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleDeleteDraft(draft.id)}
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Hapus
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
