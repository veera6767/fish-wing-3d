#include <Servo.h>
Servo leftS, rightS;
const byte LEFT_PIN = 9, RIGHT_PIN = 10, SW_PIN = 2;

// Calibrate these. If a wing moves the wrong way, swap its two values.
const int R_CLOSED = 52,  R_OPEN = 127;
const int L_CLOSED = 128, L_OPEN = 53;

float p = 0;               // 0 = closed, 1 = open
const float STEP = 0.02;   // bigger = faster

void writeWings() {
  rightS.write(R_CLOSED + (R_OPEN - R_CLOSED) * p);
  leftS.write (L_CLOSED + (L_OPEN - L_CLOSED) * p);
}
void setup() {
  pinMode(SW_PIN, INPUT_PULLUP);
  writeWings();            // set closed before attaching
  leftS.attach(LEFT_PIN);
  rightS.attach(RIGHT_PIN);
}
void loop() {
  float target = (digitalRead(SW_PIN) == LOW) ? 1.0 : 0.0;
  if (p < target) p = min(p + STEP, target);
  if (p > target) p = max(p - STEP, target);
  writeWings();            // both servos update together
  delay(15);
}
