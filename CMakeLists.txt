cmake_minimum_required(VERSION 3.15)
project(taskflow CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

# Find Drogon package
find_package(Drogon REQUIRED)

add_executable(taskflow
    src/main.cc
    src/controllers/RootController.cc
    src/controllers/HealthController.cc
    src/controllers/UserController.cc
    src/controllers/TaskController.cc
    src/controllers/SubtaskController.cc
    src/controllers/CommentController.cc
    src/controllers/WorkspaceController.cc
    src/controllers/AiController.cc
    src/middleware/CorsFilter.cc
    src/middleware/JwtFilter.cc
)

target_link_libraries(taskflow PRIVATE Drogon::Drogon)

target_include_directories(taskflow PRIVATE ${CMAKE_CURRENT_SOURCE_DIR}/src)
