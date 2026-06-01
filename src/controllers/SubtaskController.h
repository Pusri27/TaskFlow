#pragma once

#include <drogon/HttpController.h>
#include <functional>

class SubtaskController : public drogon::HttpController<SubtaskController> {
public:
    METHOD_LIST_BEGIN
    ADD_METHOD_TO(SubtaskController::getSubtasks, "/api/v1/tasks/{id}/subtasks", drogon::Get, "JwtFilter", "CorsFilter");
    ADD_METHOD_TO(SubtaskController::createSubtask, "/api/v1/tasks/{id}/subtasks", drogon::Post, "JwtFilter", "CorsFilter");
    ADD_METHOD_TO(SubtaskController::toggleSubtask, "/api/v1/subtasks/{id}", drogon::Put, "JwtFilter", "CorsFilter");
    ADD_METHOD_TO(SubtaskController::deleteSubtask, "/api/v1/subtasks/{id}", drogon::Delete, "JwtFilter", "CorsFilter");
    METHOD_LIST_END

    void getSubtasks(const drogon::HttpRequestPtr &req,
                    std::function<void(const drogon::HttpResponsePtr &)> &&callback,
                    int64_t id);

    void createSubtask(const drogon::HttpRequestPtr &req,
                     std::function<void(const drogon::HttpResponsePtr &)> &&callback,
                     int64_t id);

    void toggleSubtask(const drogon::HttpRequestPtr &req,
                     std::function<void(const drogon::HttpResponsePtr &)> &&callback,
                     int64_t id);

    void deleteSubtask(const drogon::HttpRequestPtr &req,
                     std::function<void(const drogon::HttpResponsePtr &)> &&callback,
                     int64_t id);
};
