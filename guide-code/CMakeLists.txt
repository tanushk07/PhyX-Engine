# Small, standalone programs behind every code listing and every number in the guide.
# Each .cpp in guide-code/<folder>/ becomes its own executable named <folder>_<file>,
# for example guide-code/l02-bounce/attempt1.cpp -> l02-bounce_attempt1.
# Build:  cmake -S guide-code -B build-guide  &&  cmake --build build-guide
cmake_minimum_required(VERSION 3.16)
project(phyx_guide_code CXX)
set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

file(GLOB GUIDE_DIRS LIST_DIRECTORIES true ${CMAKE_CURRENT_SOURCE_DIR}/*)
foreach(dir ${GUIDE_DIRS})
  get_filename_component(folder ${dir} NAME)
  if(NOT IS_DIRECTORY ${dir} OR folder STREQUAL "common")
    continue()
  endif()
  file(GLOB sources ${dir}/*.cpp)
  foreach(src ${sources})
    get_filename_component(name ${src} NAME_WE)
    set(target ${folder}_${name})
    add_executable(${target} ${src})
    # Lessons may use the engine's own math and physics headers once the reader has built them.
    target_include_directories(${target} PRIVATE
      ${CMAKE_CURRENT_SOURCE_DIR}/common
      ${CMAKE_CURRENT_SOURCE_DIR}/../src/math
      ${CMAKE_CURRENT_SOURCE_DIR}/../src/physics)
  endforeach()
endforeach()
