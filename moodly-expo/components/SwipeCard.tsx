import React, { useRef, forwardRef, useImperativeHandle } from 'react';
import { Animated, PanResponder, StyleSheet, Text, View, Dimensions, PanResponderGestureState } from 'react-native';

const { width } = Dimensions.get('window');
const SWIPE_THRESHOLD = width * 0.25;

type SwipeCardProps = {
  text: string;
  onSwipe?: (direction: 'left' | 'right') => void;
  interactive?: boolean;
  cardStyle?: object;
};

export type SwipeCardHandle = {
  swipeLeft: () => void;
  swipeRight: () => void;
};

const SwipeCard = forwardRef<SwipeCardHandle, SwipeCardProps>(({ text, onSwipe, interactive = true, cardStyle }, ref) => {
  const pan = useRef(new Animated.ValueXY()).current;

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderMove: Animated.event([null, { dx: pan.x, dy: pan.y }], {
        useNativeDriver: false,
      }),
      onPanResponderRelease: (_: any, gesture: PanResponderGestureState) => {
        const { dx } = gesture;
        if (dx > SWIPE_THRESHOLD) {
          animateOffScreen('right');
        } else if (dx < -SWIPE_THRESHOLD) {
          animateOffScreen('left');
        } else {
          Animated.spring(pan, {
            toValue: { x: 0, y: 0 },
            useNativeDriver: false,
          }).start();
        }
      },
    })
  ).current;

  const rotate = pan.x.interpolate({
    inputRange: [-width, 0, width],
    outputRange: ['-10deg', '0deg', '10deg'],
  });

  function animateOffScreen(direction: 'left' | 'right') {
    const toX = direction === 'right' ? width + 100 : -width - 100;
    Animated.timing(pan, {
      toValue: { x: toX, y: 0 },
      duration: 200,
      useNativeDriver: false,
    }).start(() => {
      onSwipe && onSwipe(direction);
      pan.setValue({ x: 0, y: 0 });
    });
  }

  useImperativeHandle(ref, () => ({
    swipeLeft: () => animateOffScreen('left'),
    swipeRight: () => animateOffScreen('right'),
  }));

  return (
    <Animated.View
      style={[
        styles.card,
        { transform: [{ translateX: pan.x }, { translateY: pan.y }, { rotate }] },
        cardStyle,
      ]}
      {...(interactive ? panResponder.panHandlers : {})}
    >
      <Text style={styles.cardText}>{text}</Text>
    </Animated.View>
  );
});

export default SwipeCard;

const styles = StyleSheet.create({
  card: {
    width: '100%',
    padding: 28,
    borderRadius: 12,
    backgroundColor: '#fff',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardText: {
    fontSize: 18,
    fontWeight: '600',
    textAlign: 'center',
  },
});
