#pragma once

#include <drogon/HttpController.h>
#include <functional>

class CommentController : public drogon::HttpController<CommentController> {
public:
    METHOD_LIST_BEGIN
    ADD_METHOD_TO(CommentController::getComments, "/api/v1/tasks/{id}/comments", drogon::Get, "JwtFilter", "CorsFilter");
    ADD_METHOD_TO(CommentController::createComment, "/api/v1/tasks/{id}/comments", drogon::Post, "JwtFilter", "CorsFilter");
    METHOD_LIST_END

    void getComments(const drogon::HttpRequestPtr &req,
                    std::function<void(const drogon::HttpResponsePtr &)> &&callback,
                    int64_t id);

    void createComment(const drogon::HttpRequestPtr &req,
                     std::function<void(const drogon::HttpResponsePtr &)> &&callback,
                     int64_t id);
};
