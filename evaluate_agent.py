
from multi_tool_agent import calculator, get_order_status

test_cases = [
    ("Addition", calculator, {"expression": "25 + 75"}, "100"),
    ("Multiplication", calculator, {"expression": "25 * 4"}, "100"),
    ("Division", calculator, {"expression": "120 / 4"}, "30.0"),
    ("Negative number", calculator, {"expression": "-5 + 10"}, "5"),
    ("Division by zero", calculator, {"expression": "10 / 0"}, "Calculation error"),
    ("Unsafe expression", calculator, {"expression": "print(100)"}, "Calculation error"),
    ("Shipped order", get_order_status, {"order_id": "ORD101"}, "Shipped"),
    ("Delivered order", get_order_status, {"order_id": "ORD102"}, "Delivered"),
    ("Processing order", get_order_status, {"order_id": "ORD103"}, "Processing"),
    ("Invalid order", get_order_status, {"order_id": "ORD999"}, "Order not found"),
]


def run_evaluation():

    passed = 0
    total = len(test_cases)

    print("\n===== AGENT TOOL EVALUATION =====\n")

    for name, tool, arguments, expected in test_cases:

        try:
            actual = str(tool.invoke(arguments))

            if expected.startswith("Calculation error"):
                success = actual.startswith(expected)
            else:
                success = actual == expected

            if success:
                passed += 1
                print(f"PASS | {name}")
            else:
                print(f"FAIL | {name}")
                print(f"Expected: {expected}")
                print(f"Actual: {actual}")

        except Exception as exc:
            print(f"FAIL | {name}: {exc}")

    accuracy = passed / total * 100

    print("\n===== EVALUATION REPORT =====")
    print(f"Total tests: {total}")
    print(f"Passed: {passed}")
    print(f"Failed: {total - passed}")
    print(f"Pass rate: {accuracy:.2f}%")

    return passed == total


if __name__ == "__main__":
    raise SystemExit(0 if run_evaluation() else 1)
