import { X } from 'lucide-react-native';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Pdf from 'react-native-pdf';
import { isAvailableAsync, shareAsync } from 'expo-sharing';
import { AppText } from '@/components/ui/app-text';
import { colors, icon, radius, space, touch } from '@/theme/tokens';
import { downloadMediaToCache } from '@/utils/media-cache';

export interface ViewableFile {
  id: string;
  url: string;
  name: string;
  contentType: string;
}

export function canPreview(contentType: string | undefined | null): boolean {
  if (!contentType) return false;
  return contentType === 'application/pdf' || contentType.startsWith('image/');
}

interface DocumentViewerContextValue {
  view: (file: ViewableFile) => void;
}

const DocumentViewerContext = createContext<DocumentViewerContextValue | null>(null);

export function useDocumentViewer(): DocumentViewerContextValue {
  const ctx = useContext(DocumentViewerContext);
  if (!ctx) throw new Error('useDocumentViewer must be used within DocumentViewerProvider');
  return ctx;
}

export function DocumentViewerProvider({ children }: { children: ReactNode }) {
  const [file, setFile] = useState<ViewableFile | null>(null);
  const view = useCallback((next: ViewableFile) => setFile(next), []);
  const value = useMemo(() => ({ view }), [view]);
  return (
    <DocumentViewerContext.Provider value={value}>
      {children}
      {file ? <DocumentViewerModal file={file} onClose={() => setFile(null)} /> : null}
    </DocumentViewerContext.Provider>
  );
}

function OpenExternallyButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={styles.openButton}>
      <AppText variant="label" weight="semibold" style={styles.openLabel}>
        Open in your PDF app
      </AppText>
    </Pressable>
  );
}

function PdfView({ id, url, name, contentType }: ViewableFile) {
  const { width } = useWindowDimensions();
  const [localUri, setLocalUri] = useState<string | null>(url.startsWith('file') ? url : null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [stalled, setStalled] = useState(false);

  useEffect(() => {
    if (url.startsWith('file')) return undefined;
    let active = true;
    downloadMediaToCache(id, name, contentType, url)
      .then((uri) => {
        if (active) setLocalUri(uri);
      })
      .catch(() => {
        if (active) {
          setFailed(true);
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [id, url, name, contentType]);

  useEffect(() => {
    if (!localUri || !loading) return undefined;
    const timer = setTimeout(() => setStalled(true), 7000);
    return () => clearTimeout(timer);
  }, [localUri, loading]);

  const openExternally = () => {
    const target = localUri ?? url;
    void isAvailableAsync()
      .then((ok) =>
        ok ? shareAsync(target, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' }) : undefined,
      )
      .catch(() => undefined);
  };

  if (failed) {
    return (
      <View style={[styles.center, { width }]}>
        <AppText tone="muted" center>
          This PDF could not be opened here.
        </AppText>
        <OpenExternallyButton onPress={openExternally} />
      </View>
    );
  }

  if (!localUri) {
    return (
      <View style={[styles.center, { width }]}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={[styles.fill, { width }]}>
      <Pdf
        source={{ uri: localUri }}
        style={[styles.pdf, { width }]}
        onLoadComplete={() => setLoading(false)}
        onError={() => {
          setFailed(true);
          setLoading(false);
        }}
        trustAllCerts={false}
      />
      {loading ? (
        <View style={styles.loader}>
          <ActivityIndicator color={colors.primary} />
          {stalled ? <OpenExternallyButton onPress={openExternally} /> : null}
        </View>
      ) : null}
    </View>
  );
}

function DocumentViewerModal({ file, onClose }: { file: ViewableFile; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const isPdf = file.contentType === 'application/pdf';
  const isImage = file.contentType.startsWith('image/');

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <View style={styles.container}>
        <View style={[styles.header, { paddingTop: insets.top + space.sm }]}>
          <AppText variant="label" weight="semibold" numberOfLines={1} style={styles.flex}>
            {file.name}
          </AppText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            hitSlop={space.sm}
            onPress={onClose}
            style={styles.close}
          >
            <X size={icon.md} color={colors.text} />
          </Pressable>
        </View>
        <View style={styles.body}>
          {isPdf ? (
            <PdfView
              key={file.url}
              id={file.id}
              url={file.url}
              name={file.name}
              contentType={file.contentType}
            />
          ) : isImage ? (
            <ScrollView
              style={styles.fill}
              contentContainerStyle={styles.imageWrap}
              maximumZoomScale={4}
              minimumZoomScale={1}
              centerContent
            >
              <Image
                source={{ uri: file.url }}
                style={{ width, height: height - insets.top - insets.bottom - 56 }}
                resizeMode="contain"
              />
            </ScrollView>
          ) : (
            <AppText tone="muted" center>
              This file cannot be previewed here.
            </AppText>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingBottom: space.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  flex: { flex: 1 },
  fill: { flex: 1 },
  close: {
    width: touch.minHeight,
    height: touch.minHeight,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
  },
  openButton: {
    marginTop: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
  },
  openLabel: { color: colors.textInverse },
  pdf: { flex: 1, width: '100%', backgroundColor: colors.background },
  imageWrap: { flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
  loader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
