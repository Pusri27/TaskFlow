#pragma once

#include <drogon/HttpController.h>
#include <functional>

class AiController : public drogon::HttpController<AiController> {
public:
    METHOD_LIST_BEGIN
    ADD_METHOD_TO(AiController::getStatus, "/api/v1/ai/status", drogon::Get, drogon::Options, "CorsFilter");
    ADD_METHOD_TO(AiController::generateBreakdown, "/api/v1/ai/breakdown", drogon::Post, drogon::Options, "CorsFilter");
    METHOD_LIST_END

    void getStatus(const drogon::HttpRequestPtr &req,
                   std::function<void(const drogon::HttpResponsePtr &)> &&callback);

    void generateBreakdown(const drogon::HttpRequestPtr &req,
                           std::function<void(const drogon::HttpResponsePtr &)> &&callback);
};
