import { useAudioPlayer } from "expo-audio";
import { useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Platform,
  Text,
  View,
} from "react-native";
import ActionButton from "./ActionButton";
import FormModal from "./FormModal";

type Props = {
  name: string;
  team: string;
  ageGroup: string;
  season: string;
  primary: string;
  secondary: string;
  onClose: () => void;
};
export default function SigningCelebration({
  name,
  team,
  ageGroup,
  season,
  primary,
  secondary,
  onClose,
}: Props) {
  const progress = useRef(new Animated.Value(0)).current;
  const stamp = useRef(new Animated.Value(0)).current;
  const burst = useRef(new Animated.Value(0)).current;
  const player = useAudioPlayer(require("../../assets/audio/pba-pencil.wav"));
  const stampPlayer = useAudioPlayer(
    require("../../assets/audio/pba-stamp.wav")
  );
  const [sound, setSound] = useState(true);
  const [width, setWidth] = useState(0);
  const [run, setRun] = useState(0);
  const [finished, setFinished] = useState(false);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const colour = (value: string, fallback: string) =>
    /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
  useEffect(() => {
    if (!width) return;
    let active = true;
    let animation: Animated.CompositeAnimation | undefined;
    progress.setValue(0);
    stamp.setValue(0);
    burst.setValue(0);
    setFinished(false);
    async function start() {
      const reduced = await AccessibilityInfo.isReduceMotionEnabled().catch(
        () => false,
      );
      if (!active) return;
      if (reduced) {
        progress.setValue(1);
        stamp.setValue(1);
        setFinished(true);
        return;
      }
      if (sound) {
        try {
          await player.seekTo(0);
          if (active) player.play();
        } catch {
          if (active) setAudioBlocked(true);
        }
      }
      if (!active) return;
      animation = Animated.sequence([
        Animated.timing(progress, {
          toValue: 1,
          duration: 2200,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: false,
        }),
        Animated.timing(stamp, {
          toValue: 0.65,
          duration: 100,
          useNativeDriver: false,
        }),
        Animated.parallel([
          Animated.spring(stamp, {
            toValue: 1,
            friction: 5,
            useNativeDriver: false,
          }),
          Animated.timing(burst, {
            toValue: 1,
            duration: 3200,
            easing: Easing.linear,
            useNativeDriver: false,
          }),
        ]),
      ]);
      animation.start(({ finished: done }) => {
        if (active && done) setFinished(true);
      });
    }
    let stampPlayed = false;
    const listener = burst.addListener(({ value }) => {
      if (active && sound && !stampPlayed && value > 0) {
        stampPlayed = true;
        void stampPlayer.seekTo(0)
          .then(() => {
            if (active) stampPlayer.play();
          })
          .catch(() => {});
      }
    });
    void start();
    return () => {
      active = false;
      animation?.stop();
      burst.removeListener(listener);
      try {
        player.pause();
        stampPlayer.pause();
      } catch {}
    };
  }, [width, run, sound, player, stampPlayer, progress, stamp, burst]);
  return (
    <FormModal visible title="New Signing" busy={false} onCancel={onClose}>
      <View
        style={{
          backgroundColor: "#101722",
          borderRadius: 16,
          padding: 18,
          gap: 14,
          alignItems: "center",
          borderTopWidth: 12,
          borderTopColor: colour(primary, "#168aff"),
          borderBottomWidth: 12,
          borderBottomColor: colour(secondary, "#168aff"),
        }}
      >
        <Text
          style={{
            color: "white",
            fontSize: 24,
            fontWeight: "900",
            fontStyle: "italic",
          }}
        >
          PB<Text style={{ color: "#2998ff" }}>A</Text>
        </Text>
        <Text style={{ color: "#c2cbd7", fontSize: 10, letterSpacing: 2 }}>
          PLAY. BELIEVE. ACHIEVE.
        </Text>
        <Text
          style={{ color: "#69b7ff", letterSpacing: 3, fontWeight: "bold" }}
        >
          NEW SIGNING
        </Text>
        <Text
          style={{
            color: "white",
            fontSize: 16,
            fontWeight: "700",
            textAlign: "center",
          }}
        >
          WELCOME TO
        </Text>
        <Text
          style={{
            color: "white",
            fontSize: 30,
            fontWeight: "900",
            textAlign: "center",
          }}
        >
          {team.toUpperCase()}
        </Text>
        {!!ageGroup.trim() && (
          <Text
            style={{
              color: "#c2cbd7",
              fontSize: 20,
              fontWeight: "700",
              textAlign: "center",
              marginTop: -8,
            }}
          >
            {ageGroup}
          </Text>
        )}
        <View
          style={{
            flexDirection: "row",
            alignSelf: "stretch",
            height: 12,
            borderRadius: 4,
            overflow: "hidden",
            borderWidth: 1,
            borderColor: "#ffffff55",
          }}
        >
          <View style={{
            flex: 1,
            backgroundColor: colour(primary, "#168aff"),
          }} />
          <View style={{
            flex: 1,
            backgroundColor: colour(secondary, "#ffffff"),
          }} />
        </View>
        <View
          style={{
            backgroundColor: "#faf9f4",
            borderTopWidth: 6,
            borderTopColor: colour(primary, "#168aff"),
            borderBottomWidth: 6,
            borderBottomColor: colour(secondary, "#168aff"),
            borderRadius: 6,
            padding: 16,
            alignSelf: "stretch",
            gap: 12,
          }}
        >
          <Text style={{ color: "#555", fontSize: 10, letterSpacing: 1 }}>
            PLAYER SIGNING · {season}
          </Text>
          <View
            onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
            style={{ minHeight: 90, justifyContent: "center" }}
          >
            {width > 0 && (
              <Animated.View
                style={{
                  overflow: "hidden",
                  width: progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, width],
                  }),
                }}
              >
                <Text
                  style={{
                    width,
                    textAlign: "center",
                    color: "#172c49",
                    fontSize: 48,
                    lineHeight: 60,
                    fontStyle: "italic",
                    fontFamily: Platform.select({
                      ios: "Snell Roundhand",
                      android: "cursive",
                      web: "Snell Roundhand, Brush Script MT, Segoe Script, cursive",
                      default: "serif",
                    }),
                  }}
                >
                  {name}
                </Text>
              </Animated.View>
            )}
          </View>
          <Text
            style={{
              color: "#333",
              borderTopWidth: 1,
              borderColor: "#aaa",
              paddingTop: 8,
              textAlign: "center",
              fontWeight: "600",
            }}
          >
            {name.toUpperCase()}
          </Text>
        </View>
        <Animated.View
          style={{
            opacity: stamp,
            transform: [
              {
                scale: stamp.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.65, 1],
                }),
              },
            ],
            borderWidth: 2,
            borderColor: "#75df9b",
            borderRadius: 6,
            padding: 8,
          }}
        >
          <Text
            style={{
              color: "#75df9b",
              fontSize: 23,
              fontWeight: "900",
              letterSpacing: 4,
            }}
          >
            ✓ SIGNED
          </Text>
        </Animated.View>
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: 0,
            right: 0,
            overflow: "hidden",
            borderRadius: 16,
            zIndex: 10,
          }}
        >
          {Array.from({ length: 48 }, (_, i) => {
            const delay = (i % 9) * 0.025;
            const drift = Math.sin(i * 2.4) * 35;
            const fall = 650 + (i % 7) * 45;
            return (
              <Animated.View
                key={i}
                style={{
                  position: "absolute",
                  top: -15,
                  left: `${3 + ((i * 37) % 94)}%`,
                  width: 3 + (i % 4),
                  height: 6 + (i % 5),
                  borderRadius: i % 3 === 0 ? 4 : 1,
                  backgroundColor: [
                    colour(primary, "#168aff"),
                    colour(secondary, "#ffffff"),
                    "#FFD700",
                    "#75DF9B",
                    "#FF719A",
                    "#69B7FF",
                  ][i % 6],
                  opacity: burst.interpolate({
                    inputRange: [0, delay + 0.01, delay + 0.08, 0.8, 1],
                    outputRange: [0, 0, 0.95, 0.85, 0],
                  }),
                  transform: [
                    {
                      translateY: burst.interpolate({
                        inputRange: [0, delay + 0.01, 1],
                        outputRange: [0, 0, fall],
                      }),
                    },
                    {
                      translateX: burst.interpolate({
                        inputRange: [0, 0.5, 1],
                        outputRange: [0, drift, -drift],
                      }),
                    },
                    {
                      rotate: burst.interpolate({
                        inputRange: [0, 1],
                        outputRange: [
                          `${i * 31}deg`,
                          `${i * 31 + (i % 2 ? 720 : -720)}deg`,
                        ],
                      }),
                    },
                  ],
                }}
              />
            );
          })}
        </View>
        <Text style={{ color: "white", textAlign: "center" }}>
          Welcome to the team, {name}.
        </Text>
        <Text style={{ color: "#c2cbd7", fontSize: 12 }}>
          Every performance counts.
        </Text>
      </View>
      {audioBlocked && <Text>Sound may require tapping Replay.</Text>}
      <ActionButton
        label={sound ? "Sound: On" : "Sound: Off"}
        variant="neutral"
        onPress={() => setSound((v) => !v)}
      />
      <ActionButton
        label="Replay signing"
        variant="neutral"
        onPress={() => setRun((v) => v + 1)}
      />
      <ActionButton
        label={finished ? "Continue" : "Skip celebration"}
        onPress={onClose}
      />
    </FormModal>
  );
}
