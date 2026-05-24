#pragma once

#include <drogon/HttpController.h>
#include <functional>

class TaskController : public drogon::HttpController<TaskController> {
public:
    METHOD_LIST_BEGIN
    ADD_METHOD_TO(TaskController::getTasks, "/api/v1/tasks", drogon::Get, "JwtFilter", "CorsFilter");
    ADD_METHOD_TO(TaskController::createTask, "/api/v1/tasks", drogon::Post, "JwtFilter", "CorsFilter");
    ADD_METHOD_TO(TaskController::getTaskById, "/api/v1/tasks/{id}", drogon::Get, "JwtFilter", "CorsFilter");
    ADD_METHOD_TO(TaskController::updateTask, "/api/v1/tasks/{id}", drogon::Put, "JwtFilter", "CorsFilter");
    ADD_METHOD_TO(TaskController::deleteTask, "/api/v1/tasks/{id}", drogon::Delete, "JwtFilter", "CorsFilter");
    METHOD_LIST_END

    void getTasks(const drogon::HttpRequestPtr &req,
                 std::function<void(const drogon::HttpResponsePtr &)> &&callback);

    void createTask(const drogon::HttpRequestPtr &req,
                  std::function<void(const drogon::HttpResponsePtr &)> &&callback);

    void getTaskById(const drogon::HttpRequestPtr &req,
                    std::function<void(const drogon::HttpResponsePtr &)> &&callback,
                    int64_t id);

    void updateTask(const drogon::HttpRequestPtr &req,
                    std::function<void(const drogon::HttpResponsePtr &)> &&callback,
                    int64_t id);

    void deleteTask(const drogon::HttpRequestPtr &req,
                    std::function<void(const drogon::HttpResponsePtr &)> &&callback,
                    int64_t id);
};
