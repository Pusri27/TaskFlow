#include "CorsFilter.h"

void CorsFilter::doFilter(const drogon::HttpRequestPtr &req,
                          drogon::FilterCallback &&cb,
                          drogon::FilterChainCallback &&chainCb) {
    if (req->method() == drogon::Options) {
        auto res = drogon::HttpResponse::newHttpResponse();
        res->addHeader("Access-Control-Allow-Origin", "*");
        res->addHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
        res->addHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
        res->setStatusCode(drogon::k200OK);
        cb(res);
        return;
    }
    chainCb();
}
