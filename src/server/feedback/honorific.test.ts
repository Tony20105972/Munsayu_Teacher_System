import { describe, expect, it } from "vitest";
import { renderHonorific } from "./honorific";

describe("renderHonorific", () => {
  it("받침 있는 이름은 호칭에 이를 붙이고 조사를 고친다", () => {
    expect(renderHonorific("{호칭}는 책을 읽었습니다.", "민준")).toBe(
      "민준이는 책을 읽었습니다.",
    );
  });

  it("받침 없는 이름은 그대로 두고 조사만 맞춘다", () => {
    expect(renderHonorific("{호칭}는 책을 읽었습니다.", "서아")).toBe(
      "서아는 책을 읽었습니다.",
    );
  });

  it("조사 4쌍 모두 받침에 맞춰 고친다", () => {
    expect(renderHonorific("{호칭}이 발표했습니다.", "민준")).toBe(
      "민준이가 발표했습니다.",
    );
    expect(renderHonorific("{호칭}을 칭찬했습니다.", "민준")).toBe(
      "민준이를 칭찬했습니다.",
    );
    expect(renderHonorific("{호칭}와 이야기했습니다.", "민준")).toBe(
      "민준이와 이야기했습니다.",
    );
  });

  it("{호칭} 뒤에 조사가 아닌 글자가 오면 이름만 바꾼다", () => {
    expect(renderHonorific("{호칭} 학생은 성실합니다.", "민준")).toBe(
      "민준이 학생은 성실합니다.",
    );
  });

  it("{호칭}이 문장 끝에 오면 이름만 바꾼다", () => {
    expect(renderHonorific("잘한 사람은 {호칭}", "서아")).toBe(
      "잘한 사람은 서아",
    );
  });

  it("강사가 이름을 직접 쓴 자리는 그대로 둔다", () => {
    expect(renderHonorific("민준이는 책을 읽었습니다.", "민준")).toBe(
      "민준이는 책을 읽었습니다.",
    );
  });

  it("{호칭}이 여러 번 나오면 모두 바꾼다", () => {
    expect(
      renderHonorific("{호칭}는 {호칭}의 생각을 말했습니다.", "하늘"),
    ).toBe("하늘이는 하늘이의 생각을 말했습니다.");
  });
});
