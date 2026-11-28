import { useMemo, useRef, useState } from "react";
import { type LayoutChangeEvent, PanResponder, StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { radius, useAppTheme } from "@/theme";

export interface SignatureValue {
  svgPath: string;
  width: number;
  height: number;
}

const round = (n: number) => Math.round(n * 10) / 10;

/**
 * Draw-with-your-finger signature pad built on react-native-svg.
 * Produces an SVG path made of M and L commands, which the API stores and
 * draws into the PDF report. To clear it, remount it with a new `key`.
 */
export function SignaturePad({ height = 220, onChange }: { height?: number; onChange: (value: SignatureValue | null) => void }) {
  const { colors, isDark } = useAppTheme();
  const [strokes, setStrokes] = useState<string[]>([]);
  const [live, setLive] = useState("");
  const current = useRef("");
  const width = useRef(0);
  const strokesRef = useRef<string[]>([]);

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (e) => {
          const { locationX, locationY } = e.nativeEvent;
          current.current = `M${round(locationX)} ${round(locationY)}`;
          setLive(current.current);
        },
        onPanResponderMove: (e) => {
          const { locationX, locationY } = e.nativeEvent;
          current.current += ` L${round(locationX)} ${round(locationY)}`;
          setLive(current.current);
        },
        onPanResponderRelease: () => {
          if (!current.current) return;
          strokesRef.current = [...strokesRef.current, current.current];
          setStrokes(strokesRef.current);
          current.current = "";
          setLive("");
          onChange({ svgPath: strokesRef.current.join(" "), width: Math.round(width.current), height });
        },
      }),
    [height, onChange],
  );

  const ink = isDark ? "#f9fafb" : "#111827";

  return (
    <View
      onLayout={(e: LayoutChangeEvent) => {
        width.current = e.nativeEvent.layout.width;
      }}
      style={[styles.pad, { height, borderColor: colors.border, backgroundColor: colors.inputBackground }]}
      {...responder.panHandlers}
    >
      <Svg width="100%" height="100%" pointerEvents="none">
        {strokes.map((d, i) => (
          <Path key={i} d={d} stroke={ink} strokeWidth={2.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        ))}
        {live ? <Path d={live} stroke={ink} strokeWidth={2.5} fill="none" strokeLinecap="round" strokeLinejoin="round" /> : null}
      </Svg>
    </View>
  );
}

/** Read-only preview of a saved signature, scaled to fit. */
export function SignaturePreview({ svgPath, width, height }: SignatureValue) {
  const { colors, isDark } = useAppTheme();
  return (
    <View style={[styles.preview, { borderColor: colors.border, backgroundColor: colors.inputBackground }]}>
      <Svg width="100%" height={120} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMidYMid meet">
        <Path d={svgPath} stroke={isDark ? "#f9fafb" : "#111827"} strokeWidth={2.5} fill="none" strokeLinecap="round" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  pad: { borderWidth: 2, borderStyle: "dashed", borderRadius: radius.md, overflow: "hidden" },
  preview: { borderWidth: 1.5, borderRadius: radius.md, padding: 8 },
});
