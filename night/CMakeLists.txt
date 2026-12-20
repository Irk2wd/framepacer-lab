cmake_minimum_required(VERSION 3.20)
project(NightBridge LANGUAGES CXX)

add_executable(NightBridge src/bridge.cpp)
target_compile_features(NightBridge PRIVATE cxx_std_17)
if(MSVC)
  set_property(TARGET NightBridge PROPERTY MSVC_RUNTIME_LIBRARY "MultiThreaded$<$<CONFIG:Debug>:Debug>")
endif()
find_package(Python3 3.9 REQUIRED COMPONENTS Interpreter)
enable_testing()
add_test(NAME RenderNightBridge COMMAND "${Python3_EXECUTABLE}" "${CMAKE_CURRENT_SOURCE_DIR}/build_report.py"
  "$<TARGET_FILE:NightBridge>" "${CMAKE_CURRENT_BINARY_DIR}/review")
add_test(NAME ReleaseRules COMMAND "${Python3_EXECUTABLE}" "${CMAKE_CURRENT_SOURCE_DIR}/test_release.py")
set_tests_properties(RenderNightBridge ReleaseRules PROPERTIES TIMEOUT 100)
