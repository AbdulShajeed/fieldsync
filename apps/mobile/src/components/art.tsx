import { Ionicons } from "@expo/vector-icons";
import { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import Svg, { Circle, Defs, G, Line, Path, Pattern, Rect } from "react-native-svg";
import { fonts, useAppTheme } from "@/theme";

/** Diagonal yellow and black warning stripes. */
export function HazardStripe({ height = 10, width = 400, color }: { height?: number; width?: number; color?: string }) {
  const { colors } = useAppTheme();
  const stripe = color ?? colors.primary;
  return (
    <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
      <Defs>
        <Pattern id="hazard" width={height * 2} height={height} patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
          <Rect width={height} height={height * 2} y={-height / 2} fill={stripe} />
        </Pattern>
      </Defs>
      <Rect width={width} height={height} fill={colors.ink} />
      <Rect width={width} height={height} fill="url(#hazard)" />
    </Svg>
  );
}

/** The FieldSync mark: a map pin made of two cut corners, with the slash accent. */
export function Logo({ size = 40 }: { size?: number }) {
  const { colors } = useAppTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Rect width="48" height="48" rx="8" fill={colors.primary} />
      <Path d="M24 8c-6.6 0-11 4.7-11 10.5C13 26 24 40 24 40s11-14 11-21.5C35 12.7 30.6 8 24 8z" fill={colors.ink} />
      <Circle cx="24" cy="18.5" r="4.2" fill={colors.primary} />
    </Svg>
  );
}

/** A little topographic tile: grid, roads, a site marker and a pulsing ring. */
export function MapTile({ height = 130, label, sublabel, onSite }: { height?: number; label: string; sublabel?: string; onSite?: boolean | null }) {
  const { colors } = useAppTheme();
  const pulse = useSharedValue(0);
  useEffect(() => {
    pulse.value = withRepeat(withTiming(1, { duration: 1800, easing: Easing.out(Easing.quad) }), -1);
  }, [pulse]);
  const ring = useAnimatedStyle(() => ({ opacity: 0.7 * (1 - pulse.value), transform: [{ scale: 0.6 + pulse.value * 1.8 }] }));
  const pin = onSite === false ? colors.warning : colors.primary;

  return (
    <View style={[styles.map, { height, borderColor: "#2C3630", backgroundColor: "#101714" }]}>
      <Svg width="100%" height="100%" viewBox="0 0 360 130" preserveAspectRatio="xMidYMid slice" style={StyleSheet.absoluteFill}>
        <G stroke="#1E2823" strokeWidth="1">
          {Array.from({ length: 13 }).map((_, i) => <Line key={`v${i}`} x1={i * 30} y1="0" x2={i * 30} y2="130" />)}
          {Array.from({ length: 6 }).map((_, i) => <Line key={`h${i}`} x1="0" y1={i * 26} x2="360" y2={i * 26} />)}
        </G>
        <Path d="M-10 96 C60 80 90 40 170 52 S300 20 370 36" stroke="#2F3C35" strokeWidth="9" fill="none" strokeLinecap="round" />
        <Path d="M-10 96 C60 80 90 40 170 52 S300 20 370 36" stroke="#43544A" strokeWidth="1.5" strokeDasharray="6 6" fill="none" />
        <Path d="M200 140 C190 100 205 80 232 60" stroke="#2F3C35" strokeWidth="6" fill="none" strokeLinecap="round" />
        <Circle cx="92" cy="30" r="22" fill="#14201A" stroke="#22322A" />
        <Circle cx="300" cy="100" r="30" fill="#14201A" stroke="#22322A" />
      </Svg>
      <View style={styles.pinWrap}>
        <Animated.View style={[styles.ring, { borderColor: pin }, ring]} />
        <View style={[styles.pin, { backgroundColor: pin, borderColor: colors.ink }]}>
          <Ionicons name="navigate" size={13} color={colors.ink} />
        </View>
      </View>
      <View style={styles.mapLabel}>
        <Text style={styles.mapLabelText} numberOfLines={1}>{label}</Text>
        {sublabel ? <Text style={styles.mapSub}>{sublabel}</Text> : null}
      </View>
    </View>
  );
}

/** Empty-state picture: a dashed frame with the icon and a few survey marks. */
export function EmptyArt({ icon }: { icon: React.ComponentProps<typeof Ionicons>["name"] }) {
  const { colors } = useAppTheme();
  return (
    <View style={{ width: 120, height: 120, alignItems: "center", justifyContent: "center" }}>
      <Svg width="120" height="120" viewBox="0 0 120 120" style={StyleSheet.absoluteFill}>
        <Rect x="8" y="8" width="104" height="104" rx="14" fill="none" stroke={colors.border} strokeWidth="2" strokeDasharray="7 7" />
        <Path d="M8 28V8h20M92 8h20v20M112 92v20H92M28 112H8V92" stroke={colors.text} strokeWidth="3" fill="none" strokeLinecap="round" />
        <Circle cx="60" cy="60" r="34" fill={colors.primary} opacity={0.9} />
      </Svg>
      <Ionicons name={icon} size={38} color={colors.primaryText} />
    </View>
  );
}

const styles = StyleSheet.create({
  map: { borderRadius: 10, borderWidth: 1, overflow: "hidden" },
  pinWrap: { position: "absolute", left: "52%", top: "36%", width: 30, height: 30, alignItems: "center", justifyContent: "center" },
  ring: { position: "absolute", width: 30, height: 30, borderRadius: 15, borderWidth: 2 },
  pin: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  mapLabel: { position: "absolute", left: 10, bottom: 8, right: 10, flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", gap: 8 },
  mapLabelText: { flex: 1, color: "#E9EEE9", fontSize: 12, fontFamily: fonts.mono, letterSpacing: 0.3 },
  mapSub: { color: "#C8F031", fontSize: 12, fontFamily: fonts.mono },
});
