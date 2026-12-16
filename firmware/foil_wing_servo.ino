#include <Servo.h>
Servo leftS, rightS;
const byte LEFT_PIN = 9, RIGHT_PIN = 10, SW_PIN = 2;

// Servo 0 deg = wings closed, 90 deg = wings open. Left servo is mirrored.
// If a wing moves the wrong way, swap that wing's two numbers.
const int R_CLOSED = 0,   R_OPEN = 90;
const int L_CLOSED = 180, L_OPEN = 90;

float p = 0;               // 0 = closed, 1 = open
const float STEP = 0.02;   // bigger = faster

void writeWings() {
  rightS.write(R_CLOSED + (R_OPEN - R_CLOSED) * p);
  leftS.write (L_CLOSED + (L_OPEN - L_CLOSED) * p);
}
void setup() {
  pinMode(SW_PIN, INPUT_PULLUP);
  writeWings();
  leftS.attach(LEFT_PIN, 500, 2400);
  rightS.attach(RIGHT_PIN, 500, 2400);
}
void loop() {
  float target = (digitalRead(SW_PIN) == LOW) ? 1.0 : 0.0;  // switch on = open
  if (p < target) p = min(p + STEP, target);
  if (p > target) p = max(p - STEP, target);
  writeWings();
  delay(15);
}
